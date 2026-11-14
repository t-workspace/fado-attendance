import "server-only"
import { openBox, settleDay } from "@/features/rewards/daily"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { assertNotSelf } from "@/lib/rbac"
import { localDate, localTime } from "@/lib/time"
import { lockUser, type Tx } from "@/lib/transaction"
import { assertAttendanceUser, todayEvents } from "./check"
import { computeDays } from "./days"

/**
 * MOD-02 — HR chấm hộ (FR-027, BR-023; API-025; SCR-013). Giờ = giờ HR bấm (`now()`), nguồn PROXY, lý do bắt buộc.
 * Người có cờ "Không có máy phù hợp": tính như chấm thường (hộp, dư công, chuỗi). Người khác: tính công, giữ chuỗi như bù công
 * (hạn mức 2 lần / tháng), không điểm — `computeDay` (·CH) + `openBox` / `settleDay` quyết theo nguồn.
 */

type Client = Tx | typeof db
type Actor = { id: string }

/** Lý do gợi ý (SCR-013) — HR có thể nhập lý do khác. */
export const PROXY_REASONS = ["Không có máy phù hợp", "Quên điện thoại", "Điện thoại hỏng / hết pin", "Lỗi vân tay / FaceID"] as const

export type ProxyInput = { userId: string; kind: "IN" | "OUT"; reason: string; idempotencyKey: string }

export async function proxyCheck(tx: Tx, actor: Actor, input: ProxyInput, timeZone: string) {
  assertNotSelf(actor, input.userId) // BR-001 / AC-093
  const reason = input.reason.trim()
  if (!reason) throw new AppError("REASON_REQUIRED", "Vui lòng chọn hoặc nhập lý do chấm hộ") // AC-092
  await lockUser(tx, input.userId) // khoá người được chấm như khi họ tự chấm (§4.8)

  const existing = await tx.attendanceEvent.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true, userId: true, kind: true, occurredAt: true } })
  if (existing) {
    if (existing.userId !== input.userId) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
    return { eventId: existing.id, kind: existing.kind, time: localTime(existing.occurredAt, timeZone), replay: true }
  }

  await assertAttendanceUser(tx, input.userId)
  const person = await tx.user.findUniqueOrThrow({ where: { id: input.userId }, select: { fullName: true } })
  const today = await todayEvents(tx, input.userId, timeZone)
  if (input.kind === "IN" && today.firstIn) {
    throw new AppError("ALREADY_CHECKED_IN", `${person.fullName} đã chấm vào lúc ${localTime(today.firstIn.occurred_at, timeZone)}`)
  }
  if (input.kind === "OUT" && !today.firstIn) throw new AppError("NOT_CHECKED_IN", `${person.fullName} chưa chấm vào hôm nay — chấm hộ vào trước`)
  // M12-04 (BR-006 sửa 14/11) — mỗi ngày một lần ra
  if (input.kind === "OUT" && today.lastOut) {
    throw new AppError("ALREADY_CHECKED_OUT", `${person.fullName} đã chấm ra lúc ${localTime(today.lastOut.occurred_at, timeZone)}`)
  }

  const [ev] = await tx.$queryRaw<{ id: string; occurred_at: Date; work_date: Date }[]>`
    INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id, reason, idempotency_key)
    VALUES (gen_random_uuid(), ${input.userId}::uuid, ${input.kind}::attendance_kind, now(), 'PROXY'::event_source,
            ${actor.id}::uuid, ${reason}, ${input.idempotencyKey})
    RETURNING id, occurred_at, work_date`
  const date = ev!.work_date.toISOString().slice(0, 10)
  if (input.kind === "IN") await openBox(tx, { userId: input.userId, date, inAt: ev!.occurred_at, source: "PROXY", timeZone })
  else await settleDay(tx, { userId: input.userId, date, today: date, timeZone })

  await writeAudit(tx, {
    actorId: actor.id, action: "attendance.proxy", targetType: "attendance_event", targetId: ev!.id,
    after: { userId: input.userId, kind: input.kind, occurredAt: ev!.occurred_at.toISOString() }, reason,
  })
  const [day] = await computeDays(tx, { userId: input.userId, from: date, to: date, today: date, timeZone })
  return { eventId: ev!.id, kind: input.kind, time: localTime(ev!.occurred_at, timeZone), replay: false, status: day?.status ?? null }
}

/** Cờ "Không có máy phù hợp" (BR-023) — HR bật / tắt; không đổi cho chính mình (BR-001). */
export async function setNoSuitableDevice(tx: Tx, actor: Actor, userId: string, value: boolean) {
  assertNotSelf(actor, userId)
  const before = await tx.user.findUnique({ where: { id: userId }, select: { noSuitableDevice: true } })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng")
  if (before.noSuitableDevice === value) return { noSuitableDevice: value }
  await tx.user.update({ where: { id: userId }, data: { noSuitableDevice: value } })
  await writeAudit(tx, {
    actorId: actor.id, action: "user.no_suitable_device", targetType: "user", targetId: userId,
    before: { noSuitableDevice: before.noSuitableDevice }, after: { noSuitableDevice: value },
  })
  return { noSuitableDevice: value }
}

export type ProxyPerson = {
  id: string
  fullName: string
  email: string
  noSuitableDevice: boolean
  inAt: string | null
  outAt: string | null
}

/** SCR-013 — người phải chấm công + giờ vào / ra hôm nay (để HR chọn đúng Vào / Ra). */
export async function proxyPeople(client: Client, timeZone: string): Promise<ProxyPerson[]> {
  const today = localDate(new Date(), timeZone)
  const [people, events] = await Promise.all([
    client.user.findMany({
      where: { attendanceExempt: false }, orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, email: true, noSuitableDevice: true }, take: 500,
    }),
    client.attendanceEvent.findMany({
      where: { voidedAt: null, workDate: new Date(`${today}T00:00:00.000Z`) }, orderBy: { occurredAt: "asc" },
      select: { userId: true, kind: true, occurredAt: true },
    }),
  ])
  const ins = new Map<string, Date>(), outs = new Map<string, Date>()
  for (const e of events) {
    if (e.kind === "IN" && !ins.has(e.userId)) ins.set(e.userId, e.occurredAt)
    if (e.kind === "OUT") outs.set(e.userId, e.occurredAt)
  }
  return people.map((p) => ({
    ...p, inAt: ins.has(p.id) ? localTime(ins.get(p.id)!, timeZone) : null, outAt: outs.has(p.id) ? localTime(outs.get(p.id)!, timeZone) : null,
  }))
}

/** Các lần chấm hộ hôm nay (SCR-013). */
export async function todayProxyEvents(client: Client, timeZone: string) {
  const today = localDate(new Date(), timeZone)
  const rows = await client.attendanceEvent.findMany({
    where: { source: "PROXY", workDate: new Date(`${today}T00:00:00.000Z`) }, orderBy: { occurredAt: "desc" }, take: 100,
    select: { id: true, kind: true, occurredAt: true, reason: true, voidedAt: true, user: { select: { fullName: true } }, createdBy: { select: { fullName: true } } },
  })
  return rows.map((r) => ({ ...r, time: localTime(r.occurredAt, timeZone) }))
}
