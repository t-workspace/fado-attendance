import "server-only"
import type { AuthenticationResponseJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server"
import { findActiveDeviceException } from "@/features/devices/review"
import { dayRewards, openBox, settleDay, type DayRewards } from "@/features/rewards/daily"
import { greetingFor } from "@/features/rewards/greetings"
import { approvedDayParts } from "@/features/requests/requests"
import { streakView, type StreakView } from "@/features/rewards/streak"
import type { db } from "@/lib/db"
import { verifyDeviceSignature } from "@/lib/device-key"
import { AppError } from "@/lib/errors"
import { Prisma } from "@/lib/generated/prisma/client"
import { localDate, localTime } from "@/lib/time"
import { lockUser, type Tx } from "@/lib/transaction"
import {
  buildAuthenticationOptions,
  CHALLENGE_TTL_MS,
  challengeOf,
  credentialIdBytes,
  verifyAuthentication,
  type RpConfig,
} from "@/lib/webauthn"
import { calendarEntry } from "./calendar"
import { requestFlags } from "./days"
import { computeDay, type DayEvent, type DayStatus } from "./engine/compute-day"
import { checkWindowError, checkWindowLabel, formatDuration, formatHm, minuteOfDay, type WorkRules } from "./engine/work-minutes"
import { isWorkday } from "./engine/workday"
import { matchNetwork } from "./networks"
import { rulesFor } from "./work-rules"

/**
 * MOD-02 — chấm vào / ra (FR-008, FR-009, FR-010). SYSTEM_DESIGN §2.4 UC-003/UC-004, §4.8 "Chấm vào", "Chấm ra".
 * Trạng thái ngày: `engine/compute-day.ts` (FR-011, M3-02) + lịch `calendar_days` (FR-012, M3-01).
 * Điểm (MOD-04, M4): chấm vào mở hộp (FR-014); chấm ra cập nhật điểm treo, dư công, mốc chuỗi (FR-014 → FR-016) — cùng transaction.
 * M12 (PO 14/11, sửa 18/11): chỉ chấm trong khung giờ HR cấu hình (mặc định 05:00–24:00); mỗi ngày một lần vào, một lần ra
 * (chấm nhầm → đơn bù công, hoặc HR / Admin gỡ lần chấm — API-067);
 * selfie cả lúc vào và lúc ra (khi bật storage).
 */

export type CheckKind = "IN" | "OUT"
export type CheckContext = {
  userId: string
  ip: string | null
  timeZone: string
  rp: RpConfig
  /** BR-019 — bắt buộc chữ ký khóa thiết bị khi chấm bằng Passkey (cờ REQUIRE_DEVICE_KEY) */
  requireDeviceKey?: boolean
  /** M12-04 — chặn chấm ngoài khung giờ (mặc định bật; test tắt để chạy được mọi giờ trong ngày) */
  enforceWindow?: boolean
}
type Client = Tx | typeof db

const E = {
  network: () => new AppError("NOT_OFFICE_NETWORK", "Bạn chưa kết nối Wi-Fi Fado (đang dùng 4G hoặc VPN?)"),
  notRegistered: () => new AppError("DEVICE_NOT_REGISTERED", "Thiết bị chưa đăng ký — vào Tôi → Thiết bị của tôi để đăng ký"),
  pending: () => new AppError("DEVICE_PENDING", "Thiết bị đang chờ HR duyệt"),
  revoked: () => new AppError("DEVICE_REVOKED", "Thiết bị đã bị thu hồi"),
  // BR-019 — Passkey đồng bộ sang máy khác (AC-073) / đã xoá dữ liệu trình duyệt (AC-075): không có khóa thiết bị
  deviceKey: () => new AppError("DEVICE_KEY_INVALID", "Thiết bị chưa được đăng ký trên máy này — đăng ký lại thiết bị để chấm công"),
  exceptionExpired: () => new AppError("DEVICE_EXCEPTION_EXPIRED", "Ngoại lệ thiết bị đã hết hạn — đăng ký thiết bị hoặc liên hệ HR"),
  exempt: () => new AppError("FORBIDDEN", "Tài khoản của bạn không cần chấm công"),
  // BR-026, BR-033, BR-025 (PO 16/11/2026) — ngày có đơn cả ngày đã duyệt: không chấm công
  requestDay: (what: string) => new AppError("REQUEST_DAY", `Hôm nay bạn ${what} (đơn đã duyệt) — không cần chấm công`),
  already: (at: Date, tz: string) => new AppError("ALREADY_CHECKED_IN", `Bạn đã chấm vào lúc ${localTime(at, tz)}`),
  notIn: () => new AppError("NOT_CHECKED_IN", "Bạn chưa chấm vào hôm nay — tạo đơn bù công"),
  // M12-04 (BR-006 sửa 14/11) — mỗi ngày một lần ra; chấm nhầm thì sửa bằng đơn bù công
  alreadyOut: (at: Date, tz: string) => new AppError("ALREADY_CHECKED_OUT", `Bạn đã chấm ra lúc ${localTime(at, tz)} — chấm nhầm thì tạo đơn bù công`),
  expired: () => new AppError("CHALLENGE_EXPIRED", "Xác thực thất bại, vui lòng thử lại"),
}

/** Lần chấm vào còn hiệu lực hôm nay (ngày theo giờ VN — BR-031) và lần ra cuối (BR-006). */
export async function todayEvents(client: Client, userId: string, timeZone: string) {
  const rows = await client.$queryRaw<{ id: string; kind: CheckKind; occurred_at: Date; source: string }[]>`
    SELECT id, kind::text AS kind, occurred_at, source::text AS source FROM attendance_events
    WHERE user_id = ${userId}::uuid AND voided_at IS NULL AND work_date = (now() AT TIME ZONE ${timeZone})::date
    ORDER BY occurred_at`
  const firstIn = rows.find((r) => r.kind === "IN") ?? null
  const lastOut = rows.filter((r) => r.kind === "OUT").at(-1) ?? null
  return { firstIn, lastOut, rows }
}

const toDayEvents = (rows: { kind: CheckKind; occurred_at: Date; source: string }[]): DayEvent[] =>
  rows.map((r) => ({ kind: r.kind, occurredAt: r.occurred_at, source: r.source as DayEvent["source"] }))

/** Đơn nghỉ / WFH / công tác đã duyệt của người này ngày `date` → tham số `computeDay` (FR-033, FR-034, BR-033). */
async function dayRequestFlags(client: Client, userId: string, date: string) {
  return requestFlags(await approvedDayParts(client, [userId], date, date), `${userId}|${date}`)
}

/**
 * BR-005 — IP văn phòng (ALLOW, không BLOCK). Từ 16/11/2026 buổi WFH không chấm công (ghi đủ giờ), nên mọi lần chấm
 * đều phải ở Wi-Fi văn phòng — WFH một buổi thì buổi còn lại chấm ở văn phòng như thường.
 */
async function assertCheckNetwork(client: Client, ctx: Pick<CheckContext, "userId" | "ip" | "timeZone">) {
  if ((await matchNetwork(client, ctx.ip)) !== "ALLOW") throw E.network()
}

/** Việc cả ngày đã duyệt hôm nay (công tác, WFH cả ngày, nghỉ phép cả ngày) → không chấm; null = chấm như thường. */
function requestDayOf(flags: ReturnType<typeof requestFlags>) {
  if (flags.trip) return "đi công tác"
  if (flags.wfh === "FULL") return "làm việc tại nhà"
  if (flags.leave === "FULL") return "nghỉ phép"
  return null
}

async function assertNoRequestDay(client: Client, userId: string, timeZone: string) {
  const what = requestDayOf(await dayRequestFlags(client, userId, localDate(new Date(), timeZone)))
  if (what) throw E.requestDay(what)
}

/** Thiết bị liên quan tới việc chấm (mới cập nhật trước) — dùng chung cho API-015 và SCR-002. */
const DEVICE_SCOPE = { status: { in: ["ACTIVE", "PENDING", "REVOKED"] } } satisfies Prisma.DeviceWhereInput

export type DeviceState = "ACTIVE" | "EXCEPTION" | "PENDING" | "REVOKED" | "EXCEPTION_EXPIRED" | "NONE"

/**
 * Trạng thái chấm của một người (BR-003, BR-018): thiết bị đang dùng → ngoại lệ còn hạn → chờ duyệt → thu hồi →
 * ngoại lệ hết hạn → chưa đăng ký. Một nguồn duy nhất để SCR-002 hiện đúng điều API-015 sẽ trả.
 */
async function deviceState(client: Client, userId: string, devices: { status: string }[]) {
  if (devices.some((d) => d.status === "ACTIVE")) return { state: "ACTIVE" as DeviceState, exception: null }
  const exception = await findActiveDeviceException(client, userId)
  if (exception) return { state: "EXCEPTION" as DeviceState, exception }
  if (devices.some((d) => d.status === "PENDING")) return { state: "PENDING" as DeviceState, exception: null }
  if (devices[0]?.status === "REVOKED") return { state: "REVOKED" as DeviceState, exception: null }
  const hadException = await client.deviceException.count({ where: { userId } })
  return { state: (hadException ? "EXCEPTION_EXPIRED" : "NONE") as DeviceState, exception: null }
}

/** Chế độ chấm của người này: Passkey của thiết bị đang dùng, hoặc ngoại lệ thiết bị (BR-003, BR-018). */
async function resolveMode(client: Client, userId: string) {
  const devices = await client.device.findMany({
    where: { userId, ...DEVICE_SCOPE },
    select: { id: true, status: true, credentialId: true, transports: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 10,
  })
  const { state } = await deviceState(client, userId, devices)
  if (state === "ACTIVE") return { mode: "PASSKEY" as const, devices }
  if (state === "EXCEPTION") return { mode: "EXCEPTION" as const, devices }
  if (state === "PENDING") throw E.pending()
  if (state === "REVOKED") throw E.revoked()
  throw state === "EXCEPTION_EXPIRED" ? E.exceptionExpired() : E.notRegistered()
}

export async function assertAttendanceUser(client: Client, userId: string) {
  const u = await client.user.findUnique({ where: { id: userId }, select: { attendanceExempt: true } })
  if (!u) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng")
  if (u.attendanceExempt) throw E.exempt()
}

/** Kiểm vào / ra theo trạng thái hôm nay (BR-006 sửa 14/11: một lần vào, một lần ra; UC-004 E1). */
export function assertKindAllowed(kind: CheckKind, today: Awaited<ReturnType<typeof todayEvents>>, timeZone: string) {
  if (kind === "IN" && today.firstIn) throw E.already(today.firstIn.occurred_at, timeZone)
  if (kind === "OUT" && !today.firstIn) throw E.notIn()
  if (kind === "OUT" && today.lastOut) throw E.alreadyOut(today.lastOut.occurred_at, timeZone)
}

/** M12-04 — chấm chỉ trong khung giờ của hôm nay (mặc định 05:00–24:00 từ 19/11/2026); ngoài khung: "Ngoài thời gian làm việc". */
async function assertCheckWindow(client: Client, ctx: Pick<CheckContext, "timeZone" | "enforceWindow">) {
  if (ctx.enforceWindow === false) return
  const now = new Date()
  const rules = await rulesFor(client, localDate(now, ctx.timeZone))
  const err = checkWindowError(minuteOfDay(now, ctx.timeZone), rules)
  if (err) throw new AppError("OUTSIDE_CHECK_WINDOW", err)
}

export type StartCheckResult =
  | { mode: "PASSKEY"; options: PublicKeyCredentialRequestOptionsJSON }
  | { mode: "EXCEPTION"; challenge: string }

/**
 * API-015 startCheck — kiểm IP, thiết bị / ngoại lệ, trạng thái hôm nay → cấp challenge 60 s (BR-004).
 * (Phase 2: thêm nội quy BR-021, selfie.)
 */
export async function startCheck(client: Client, ctx: CheckContext, kind: CheckKind): Promise<StartCheckResult> {
  await assertAttendanceUser(client, ctx.userId)
  await assertNoRequestDay(client, ctx.userId, ctx.timeZone)
  assertKindAllowed(kind, await todayEvents(client, ctx.userId, ctx.timeZone), ctx.timeZone)
  await assertCheckWindow(client, ctx)
  await assertCheckNetwork(client, ctx)
  const { mode, devices } = await resolveMode(client, ctx.userId)

  const purpose = kind === "IN" ? "CHECK_IN" : "CHECK_OUT"
  const options = mode === "PASSKEY" ? await buildAuthenticationOptions(ctx.rp, devices) : null
  const challenge = options?.challenge ?? Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url")
  await client.$executeRaw`
    INSERT INTO webauthn_challenges (id, user_id, purpose, challenge, expires_at)
    VALUES (gen_random_uuid(), ${ctx.userId}::uuid, ${purpose}::challenge_purpose, ${challenge}, now() + ${CHALLENGE_TTL_MS} * interval '1 millisecond')`
  return options ? { mode: "PASSKEY", options } : { mode: "EXCEPTION", challenge }
}

export type SubmitCheckInput = {
  kind: CheckKind
  /** Phản hồi ký của trình duyệt (chế độ PASSKEY) */
  assertion?: AuthenticationResponseJSON
  /** Challenge được cấp (chế độ EXCEPTION — không ký) */
  challenge?: string
  /** FR-021 — chữ ký khóa thiết bị trên cùng challenge (chế độ PASSKEY) */
  deviceSignature?: string
  idempotencyKey: string
  /**
   * FR-022 (chấm vào và chấm ra — M12-05, khi bật selfie) — ảnh đã upload trước transaction, hoặc `missing` (không cho quyền
   * camera / không chụp → ghi lần chấm, gắn cờ "Thiếu selfie"; lần vào thiếu ảnh không có hộp — A-45). `undefined` = chưa bật.
   */
  selfie?: { key: string; sizeBytes: number } | "missing"
}

export type CheckReceipt = {
  eventId: string
  kind: CheckKind
  at: string
  time: string
  source: "PASSKEY" | "DEVICE_EXCEPTION"
  /** BR-009 — false: ghi nhận nhưng không tính công, báo "Hôm nay không phải ngày làm việc" (AC-038) */
  workday: boolean
  /** Tên ngày lễ / nghỉ bù / làm bù trong lịch (nếu có) */
  calendarName?: string
  /** Chỉ khi ra: giờ vào, phút làm thực (BR-007), cờ ra sau 20:00, trạng thái ngày (BR-008) */
  inTime?: string
  workMinutes?: number
  after20h?: boolean
  dayStatus?: DayStatus
  credit?: number
  /** FR-013 — lời chúc sáng / tạm biệt */
  greeting: string
  /** FR-014 → FR-016 — hộp điểm, dư công, mốc chuỗi đạt trong ngày */
  rewards: DayRewards
  /** FR-016 — chuỗi đúng giờ sau lần chấm này */
  streak: Pick<StreakView, "current" | "started" | "startDays" | "next" | "brokeToday" | "frozeToday">
  /** true = bấm lặp, trả lại kết quả cũ (idempotency) */
  replay?: boolean
  /** FR-022 — "Đã lưu ảnh" (AC-076) / "Thiếu selfie" (AC-077); không có = chưa bật selfie */
  selfie?: "SAVED" | "MISSING"
  /** Chấm vào ngày làm việc: vào sau giờ bắt đầu buổi (đi muộn) — chỉ đánh dấu, không trừ công (quy tắc v3) */
  late?: boolean
  lateMinutes?: number
  /** Chấm ra (v3): ra trước giờ kết thúc buổi cuối có mặt — chỉ đánh dấu, không trừ công */
  early?: boolean
  earlyMinutes?: number
  /** BR-038 — ngày nghỉ: có đơn làm ngày nghỉ đã duyệt (tính công / tăng ca) */
  offday?: "SHIFT" | "OVERTIME" | null
}

async function receiptOf(client: Client, eventId: string, userId: string, timeZone: string, replay = false): Promise<CheckReceipt> {
  const ev = await client.attendanceEvent.findUniqueOrThrow({
    where: { id: eventId },
    select: { kind: true, occurredAt: true, source: true, workDate: true, selfieMissing: true, selfie: { select: { id: true } } },
  })
  const date = ev.workDate ? ev.workDate.toISOString().slice(0, 10) : localDate(ev.occurredAt, timeZone)
  const [calendar, rewards, streak, user, rules] = await Promise.all([
    calendarEntry(client, date),
    dayRewards(client, userId, date),
    streakView(client, { userId, today: date, timeZone }),
    client.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
    rulesFor(client, date),
  ])
  const r: CheckReceipt = {
    eventId, kind: ev.kind, at: ev.occurredAt.toISOString(), time: localTime(ev.occurredAt, timeZone),
    source: ev.source as CheckReceipt["source"], workday: isWorkday(date, calendar),
    greeting: "", rewards,
    streak: { current: streak.current, started: streak.started, startDays: streak.startDays, next: streak.next, brokeToday: streak.brokeToday, frozeToday: streak.frozeToday },
    ...(calendar ? { calendarName: calendar.name } : {}), ...(replay ? { replay } : {}),
    ...(ev.selfie ? { selfie: "SAVED" as const } : ev.selfieMissing ? { selfie: "MISSING" as const } : {}),
  }
  const flags = await dayRequestFlags(client, userId, date)
  if (!r.workday) r.offday = flags.offday
  if (ev.kind === "IN" && r.workday) {
    const day = computeDay({ date, today: date, timeZone, calendar, rules, ...flags, events: [{ kind: "IN", occurredAt: ev.occurredAt, source: ev.source }] })
    Object.assign(r, { late: day.late, lateMinutes: day.lateMinutes })
  }
  if (ev.kind === "OUT") {
    // Trạng thái ngày tính với lần ra này là lần ra cuối (FR-011, BR-006). Không lọc theo giờ: Postgres lưu micro-giây, Date chỉ mili-giây
    const ins = await client.attendanceEvent.findMany({
      where: { userId, kind: "IN", voidedAt: null, workDate: ev.workDate },
      select: { kind: true, occurredAt: true, source: true },
    })
    const events = [...ins, { kind: ev.kind, occurredAt: ev.occurredAt, source: ev.source }]
    const day = computeDay({ date, today: date, timeZone, calendar, events, rules, ...flags })
    if (day.inAt) {
      Object.assign(r, {
        inTime: localTime(day.inAt, timeZone), workMinutes: day.workMinutes ?? 0, after20h: day.after20h,
        dayStatus: day.status, credit: day.credit, early: day.early, earlyMinutes: day.earlyMinutes,
      })
    }
  }
  // FR-013 — câu chúc chọn theo id lần chấm (bấm lặp ra cùng câu); kho trống → câu mặc định
  const name = user?.fullName.trim().split(/\s+/).at(-1) ?? "" // tên gọi = từ cuối của họ tên
  r.greeting = await greetingFor(client, ev.kind === "IN" ? "MORNING" : "GOODBYE", eventId, {
    name, streak: streak.current, points: rewards.box?.points,
    workDuration: r.workMinutes !== undefined ? formatDuration(r.workMinutes) : undefined,
  })
  return r
}

/**
 * API-016 submitCheck — chạy trong transaction (§4.8): khoá `users`, idempotency, tiêu challenge, kiểm chữ ký,
 * kiểm lại IP, ghi sự kiện. Chấm vào trùng → ALREADY_CHECKED_IN (unique một phần giữ lần cuối).
 */
export async function submitCheck(tx: Tx, ctx: CheckContext, input: SubmitCheckInput): Promise<CheckReceipt> {
  await lockUser(tx, ctx.userId) // mutex theo người cho chấm + ghi điểm (ADR-008)

  // UC-003 E5 — bấm lặp / gửi lại sau mất mạng: trả kết quả cũ
  const existing = await tx.attendanceEvent.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true, userId: true } })
  if (existing) {
    if (existing.userId !== ctx.userId) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
    return receiptOf(tx, existing.id, ctx.userId, ctx.timeZone, true)
  }

  await assertAttendanceUser(tx, ctx.userId)
  await assertNoRequestDay(tx, ctx.userId, ctx.timeZone)
  const challenge = input.assertion ? challengeOf(input.assertion) : input.challenge
  if (!challenge) throw E.expired()

  // Thiết bị / ngoại lệ (BR-003, BR-018)
  let source: "PASSKEY" | "DEVICE_EXCEPTION"
  let deviceId: string | null = null
  if (input.assertion) {
    const device = await tx.device.findUnique({
      where: { credentialId: credentialIdBytes(input.assertion.rawId) },
      select: {
        id: true, userId: true, status: true, credentialId: true, credentialPublicKey: true, signCount: true, transports: true,
        devicePublicKey: true,
      },
    })
    if (!device || device.userId !== ctx.userId || device.status === "REJECTED") throw E.notRegistered()
    if (device.status === "PENDING") throw E.pending()
    if (device.status === "REVOKED") throw E.revoked()
    // BR-019 — khóa thiết bị: bắt buộc khi bật cờ; khi chưa bật, có gửi chữ ký thì vẫn phải đúng (không nhận chữ ký giả)
    const hasKey = device.devicePublicKey !== null
    if (ctx.requireDeviceKey || (hasKey && input.deviceSignature)) {
      const ok = hasKey && !!input.deviceSignature && (await verifyDeviceSignature(device.devicePublicKey, challenge, input.deviceSignature))
      if (!ok) throw E.deviceKey()
    }
    const { newCounter } = await verifyAuthentication(ctx.rp, input.assertion, challenge, {
      credentialId: device.credentialId,
      publicKey: device.credentialPublicKey,
      counter: Number(device.signCount),
      transports: device.transports,
    })
    const updated = await tx.device.updateMany({ where: { id: device.id, status: "ACTIVE" }, data: { signCount: BigInt(newCounter) } })
    if (updated.count !== 1) throw E.revoked()
    source = "PASSKEY"
    deviceId = device.id
  } else {
    if (!(await findActiveDeviceException(tx, ctx.userId))) throw (await tx.deviceException.count({ where: { userId: ctx.userId } })) ? E.exceptionExpired() : E.notRegistered()
    source = "DEVICE_EXCEPTION"
  }

  // BR-004 — challenge một lần, đúng người, đúng mục đích, còn hạn
  const purpose = input.kind === "IN" ? "CHECK_IN" : "CHECK_OUT"
  const consumed = await tx.$executeRaw`
    UPDATE webauthn_challenges SET used_at = now()
    WHERE challenge = ${challenge} AND user_id = ${ctx.userId}::uuid AND purpose = ${purpose}::challenge_purpose
      AND used_at IS NULL AND expires_at > now()`
  if (consumed !== 1) throw E.expired()

  await assertCheckNetwork(tx, ctx) // kiểm lại IP (BR-005)
  assertKindAllowed(input.kind, await todayEvents(tx, ctx.userId, ctx.timeZone), ctx.timeZone)
  await assertCheckWindow(tx, ctx) // M12-04 — kiểm lại khung giờ lúc ghi

  // FR-022 — selfie cả lần vào và lần ra (M12-05, PO 14/11 — thay AC-078)
  const selfie = input.selfie
  const selfieMissing = selfie === "missing"
  const [ev] = await tx.$queryRaw<{ id: string; occurred_at: Date; work_date: Date }[]>`
    INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, device_id, ip, created_by_id, idempotency_key, selfie_missing)
    VALUES (gen_random_uuid(), ${ctx.userId}::uuid, ${input.kind}::attendance_kind, now(), ${source}::event_source,
            ${deviceId}::uuid, ${ctx.ip}::inet, ${ctx.userId}::uuid, ${input.idempotencyKey}, ${selfieMissing})
    RETURNING id, occurred_at, work_date`
  if (selfie && selfie !== "missing") {
    await tx.selfie.create({ data: { attendanceEventId: ev!.id, objectKey: selfie.key, sizeBytes: selfie.sizeBytes } })
  }
  const date = ev!.work_date.toISOString().slice(0, 10)
  // MOD-04 trong cùng transaction (§4.8): vào → mở hộp (FR-014; thiếu selfie → không hộp, A-45); ra → dư công, mốc chuỗi
  if (input.kind === "IN") {
    await openBox(tx, { userId: ctx.userId, date, inAt: ev!.occurred_at, source, selfieMissing, timeZone: ctx.timeZone })
  }
  else await settleDay(tx, { userId: ctx.userId, date, today: date, timeZone: ctx.timeZone })
  return receiptOf(tx, ev!.id, ctx.userId, ctx.timeZone)
}

/** Vi phạm unique một-IN-mỗi-ngày (tranh chấp hai request) → mã lỗi nghiệp vụ. */
export function isOneInPerDayViolation(e: unknown) {
  return (
    (e instanceof Prisma.PrismaClientKnownRequestError && /one_in_per_day/.test(JSON.stringify(e.meta ?? {}))) ||
    (e instanceof Error && /attendance_events_one_in_per_day/.test(e.message))
  )
}

/** Vi phạm unique một-OUT-mỗi-ngày (M12-04 — hai lần bấm Chấm ra gần như cùng lúc). */
export function isOneOutPerDayViolation(e: unknown) {
  return (
    (e instanceof Prisma.PrismaClientKnownRequestError && /one_out_per_day/.test(JSON.stringify(e.meta ?? {}))) ||
    (e instanceof Error && /attendance_events_one_out_per_day/.test(e.message))
  )
}

/** Mốc giờ hôm nay cho SCR-002 (gợi ý trước khi bấm; server vẫn kiểm lại). */
export type TodayRules = {
  checkOpen: string
  checkClose: string
  /** "05:00–24:00" — khung chấm hiển thị */
  window: string
  workStart: string
  workEnd: string
  lunchStart: string
  lunchEnd: string
  lunch: string
}
const todayRulesView = (r: WorkRules): TodayRules => ({
  checkOpen: formatHm(r.checkOpen), checkClose: formatHm(r.checkClose), window: checkWindowLabel(r),
  workStart: formatHm(r.workStart), workEnd: formatHm(r.workEnd), lunchStart: formatHm(r.lunchStart), lunchEnd: formatHm(r.lunchEnd),
  lunch: `${formatHm(r.lunchStart)}–${formatHm(r.lunchEnd)}`,
})

/** API-017 getTodayStatus — dữ liệu cho SCR-002. */
export async function getTodayStatus(client: typeof db, userId: string, timeZone: string) {
  const date = localDate(new Date(), timeZone) // ngày công theo giờ VN (BR-031)
  const [today, user, devices, calendar, rewards, streak, flags, rules] = await Promise.all([
    todayEvents(client, userId, timeZone),
    client.user.findUnique({ where: { id: userId }, select: { attendanceExempt: true } }),
    client.device.findMany({
      where: { userId, ...DEVICE_SCOPE },
      select: { status: true, label: true, createdAt: true },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    calendarEntry(client, date),
    dayRewards(client, userId, date),
    streakView(client, { userId, today: date, timeZone }),
    dayRequestFlags(client, userId, date),
    rulesFor(client, date),
  ])
  const { state, exception } = await deviceState(client, userId, devices)
  const active = devices.find((d) => d.status === "ACTIVE")
  const pending = devices.find((d) => d.status === "PENDING")
  // FR-011 — trạng thái ngày hôm nay (Đang làm, Đúng giờ, Đi muộn…), tính khi đọc (ADR-007)
  const day = computeDay({ date, today: date, timeZone, calendar, events: toDayEvents(today.rows), rules, ...flags })
  return {
    day,
    attendanceExempt: !!user?.attendanceExempt,
    inTime: today.firstIn ? localTime(today.firstIn.occurred_at, timeZone) : null,
    outTime: today.lastOut ? localTime(today.lastOut.occurred_at, timeZone) : null,
    /** M12-04 — đã chấm ra: hết lượt chấm hôm nay */
    checkedOut: !!today.lastOut,
    /** M12 — mốc giờ hôm nay (khung chấm, giờ làm, hạn vào muộn) */
    rules: todayRulesView(rules),
    workMinutes: day.workMinutes,
    after20h: day.after20h,
    device: state,
    exceptionValidTo: exception?.validTo ?? null,
    /** Máy đang dùng / máy mới chờ duyệt — để báo người dùng khi máy đang cầm không ký được Passkey */
    activeDevice: active ? { label: active.label, registeredAt: active.createdAt } : null,
    pendingDevice: pending ? { label: pending.label, registeredAt: pending.createdAt } : null,
    /** BR-033 — phần ngày WFH đã duyệt hôm nay (null = không WFH) */
    wfh: flags.wfh,
    /** BR-038 — đơn làm ngày nghỉ đã duyệt hôm nay (tính công / tăng ca) */
    offday: flags.offday,
    /** Đơn cả ngày đã duyệt hôm nay → không có nút Chấm ("đi công tác" / "làm việc tại nhà" / "nghỉ phép") */
    requestDay: requestDayOf(flags),
    /** FR-014 — hộp / điểm hôm nay; FR-016 — chuỗi + dải T2–T7 */
    rewards,
    streak,
  }
}

export type TodayStatus = Awaited<ReturnType<typeof getTodayStatus>>
