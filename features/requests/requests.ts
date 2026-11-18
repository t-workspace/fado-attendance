import "server-only"
import { calendarMap } from "@/features/attendance/calendar"
import { minuteOfDay } from "@/features/attendance/engine/work-minutes"
import { addDays, isWorkday, isYmd } from "@/features/attendance/engine/workday"
import { rulesFor } from "@/features/attendance/work-rules"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { PAGE_SIZE, paged, pageWindow, type Paged } from "@/lib/pagination"
import type { LeaveType, OffdayMode, RequestStatus } from "@/lib/generated/prisma/client"
import { assertNotSelf } from "@/lib/rbac"
import { localDate, startOfLocalDay } from "@/lib/time"
import { lockUser, type Tx } from "@/lib/transaction"
import {
  correctionError,
  offdayError,
  parseHm,
  rangeError,
  requestsOverlap,
  type DayPart,
  type RangeKind,
  type RequestKind,
} from "./engine/requests"
import { isLocked, lockedThrough } from "@/features/attendance/engine/timesheet"
import { formatYmd } from "@/features/attendance/engine/workday"

/**
 * MOD-03 — đơn nghỉ phép (FR-033, BR-025, M9-01), làm việc tại nhà (BR-033, M9-07), công tác (FR-034, BR-026, M9-02),
 * bù công (FR-025, BR-022, M7-01), làm ngày nghỉ (FR-052, BR-038, M14-04) + khung chung: hủy (API-032), quản lý trực tiếp duyệt / từ chối (API-033, BR-034, BR-001, BR-027),
 * hàng chờ (API-034), đơn của tôi (API-035). Mỗi hàm ghi chạy trong transaction do action mở; công / chuỗi tự tính lại
 * khi đọc (ADR-007), mốc chuỗi trả ngay khi duyệt (FR-016).
 */

type Client = Tx | typeof db
type Actor = { id: string }

/** Múi giờ mặc định khi không truyền (action luôn truyền `env.APP_TIMEZONE`) — BR-031. */
const DEFAULT_TZ = "Asia/Ho_Chi_Minh"
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)
const ACTIVE: RequestStatus[] = ["PENDING", "APPROVED"]

function dateRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d)
  return out
}

export const KIND_LABEL: Record<RequestKind, string> = {
  LEAVE: "Nghỉ phép", WFH: "Làm việc tại nhà", TRIP: "Công tác", CORRECTION: "Bù công", OFFDAY: "Làm ngày nghỉ",
}
const AUDIT_TYPE: Record<RequestKind, string> = {
  LEAVE: "leave_request", WFH: "wfh_request", TRIP: "business_trip_request", CORRECTION: "correction_request", OFFDAY: "offday_work_request",
}
export const auditTypeOf = (kind: RequestKind) => AUDIT_TYPE[kind]

/** Phần chung của 4 bảng đơn — để hủy / duyệt / idempotency không phải viết 4 lần. */
type StatusRow = { id: string; userId: string; status: RequestStatus }
type Delegate = {
  findUnique(a: { where: { id: string } | { idempotencyKey: string }; select: { id: true; userId: true; status: true } }): Promise<StatusRow | null>
  updateMany(a: { where: object; data: object }): Promise<{ count: number }>
  count(a: { where: object }): Promise<number>
}
const model = (c: Client, kind: RequestKind) =>
  ({ LEAVE: c.leaveRequest, WFH: c.wfhRequest, TRIP: c.businessTripRequest, CORRECTION: c.correctionRequest, OFFDAY: c.offdayWorkRequest })[kind] as unknown as Delegate
const STATUS_SELECT = { id: true, userId: true, status: true } as const

/**
 * BR-036 — chốt công ngày 27: ngày thuộc kỳ đã chốt thì không tạo, hủy, duyệt / từ chối đơn (PO 16/11/2026).
 * Đơn có bất kỳ ngày nào trong kỳ đã chốt bị khoá cả đơn.
 */
export function assertPeriodOpen(firstDate: string, today: string, verb: string) {
  if (isLocked(firstDate, today)) {
    throw new AppError("PERIOD_LOCKED", `Kỳ công đến ${formatYmd(lockedThrough(today), false)} đã chốt — không ${verb} đơn cho ngày đã chốt`)
  }
}

/** Ngày đầu của đơn (nghỉ / WFH / công tác: từ ngày; bù công, làm ngày nghỉ: ngày đó). */
async function firstDateOf(client: Client, kind: RequestKind, id: string): Promise<string> {
  const where = { where: { id }, select: { fromDate: true } } as const
  const d =
    kind === "OFFDAY"
      ? (await client.offdayWorkRequest.findUnique({ where: { id }, select: { workDate: true } }))?.workDate
      : kind === "CORRECTION"
      ? (await client.correctionRequest.findUnique({ where: { id }, select: { workDate: true } }))?.workDate
      : kind === "LEAVE"
        ? (await client.leaveRequest.findUnique(where))?.fromDate
        : kind === "WFH"
          ? (await client.wfhRequest.findUnique(where))?.fromDate
          : (await client.businessTripRequest.findUnique(where))?.fromDate
  if (!d) throw new AppError("NOT_FOUND", "Không tìm thấy đơn")
  return toYmd(d)
}

export type SubmitInput = {
  kind: RequestKind
  /** Đơn theo khoảng (LEAVE, WFH, TRIP) */
  fromDate?: string
  toDate?: string
  part?: DayPart
  leaveType?: LeaveType
  reason?: string
  /** Công tác */
  destination?: string
  purpose?: string
  /** Bù công / làm ngày nghỉ: ngày đó; bù công kèm giờ "HH:mm" giờ VN */
  workDate?: string
  /** Làm ngày nghỉ: tính công theo buổi / tăng ca (BR-038) */
  mode?: OffdayMode
  inTime?: string | null
  outTime?: string | null
  idempotencyKey?: string
}

type Options = { now?: Date; timeZone?: string }

const overlapError = (other: RequestKind) =>
  new AppError("REQUEST_OVERLAP", `Trùng ngày với một đơn ${KIND_LABEL[other].toLowerCase()} đang chờ hoặc đã duyệt`)
const invalid = (message: string) => new AppError("VALIDATION_ERROR", message)

/** Đơn đang chờ / đã duyệt (nghỉ, WFH, công tác) của người này giao với [from, to]. Công tác luôn là cả ngày. */
async function activeRequests(client: Client, userId: string, from: string, to: string) {
  const where = { userId, status: { in: ACTIVE }, fromDate: { lte: toDate(to) }, toDate: { gte: toDate(from) } }
  const select = { id: true, fromDate: true, toDate: true, part: true } as const
  const [leaves, wfhs, trips] = await Promise.all([
    client.leaveRequest.findMany({ where, select }),
    client.wfhRequest.findMany({ where, select }),
    client.businessTripRequest.findMany({ where, select: { id: true, fromDate: true, toDate: true } }),
  ])
  const map = (kind: RangeKind) => (r: { id: string; fromDate: Date; toDate: Date; part?: DayPart }) => ({
    kind, id: r.id, from: toYmd(r.fromDate), to: toYmd(r.toDate), part: r.part ?? ("FULL" as DayPart),
  })
  return [...leaves.map(map("LEAVE")), ...wfhs.map(map("WFH")), ...trips.map(map("TRIP"))]
}

/** "YYYY-MM-DD" + "HH:mm" giờ VN → thời điểm UTC. */
function atLocal(ymd: string, hm: string, timeZone: string): Date {
  const start = startOfLocalDay(ymd, timeZone)!
  return new Date(start.getTime() + parseHm(hm)! * 60_000)
}

/** Kiểm dữ liệu theo loại đơn (trước khi khoá). Trả dữ liệu đã chuẩn hoá. */
async function validate(tx: Tx, input: SubmitInput, today: string, opts: Required<Options>, userId: string) {
  const reason = (input.reason ?? "").trim()
  if (input.kind === "CORRECTION") {
    if (!reason) throw invalid("Vui lòng nhập lý do")
    const workDate = input.workDate ?? ""
    const from = workDate && workDate < today ? workDate : today
    const calendar = /^\d{4}-\d{2}-\d{2}$/.test(workDate) ? await calendarMap(tx, from, today) : new Map()
    const rules = await rulesFor(tx, isYmd(workDate) ? workDate : today) // M12-02 — khung chấm của ngày cần bù
    // BR-038 — ngày nghỉ có đơn làm ngày nghỉ (chờ / đã duyệt) được bù công
    const offday = isYmd(workDate)
      ? (await tx.offdayWorkRequest.count({ where: { userId, workDate: toDate(workDate), status: { in: ACTIVE } } })) > 0
      : false
    const err = correctionError({
      offday,
      workDate, inTime: input.inTime || null, outTime: input.outTime || null, today,
      nowMinute: minuteOfDay(opts.now, opts.timeZone), isWorkday: (d) => isWorkday(d, calendar.get(d) ?? null),
      window: { open: rules.checkOpen, close: rules.checkClose },
    })
    if (err) throw invalid(err)
    return {
      kind: "CORRECTION" as const, reason, workDate,
      inAt: input.inTime ? atLocal(workDate, input.inTime, opts.timeZone) : null,
      outAt: input.outTime ? atLocal(workDate, input.outTime, opts.timeZone) : null,
    }
  }
  if (input.kind === "OFFDAY") {
    if (!reason) throw invalid("Vui lòng nhập lý do / việc cần làm")
    const workDate = input.workDate ?? ""
    const mode = input.mode
    if (mode !== "SHIFT" && mode !== "OVERTIME") throw invalid("Vui lòng chọn cách tính: tính công hoặc tăng ca")
    const calendar = isYmd(workDate) ? await calendarMap(tx, workDate, workDate) : new Map()
    const err = offdayError({ workDate, mode, today, calendar: calendar.get(workDate) ?? null })
    if (err) throw invalid(err)
    return { kind: "OFFDAY" as const, reason, workDate, mode }
  }
  const kind = input.kind
  const part: DayPart = kind === "TRIP" ? "FULL" : (input.part ?? "FULL")
  const fromDate = input.fromDate ?? "", toDateStr = input.toDate ?? ""
  if (kind === "TRIP") {
    if (!input.destination?.trim()) throw invalid("Vui lòng nhập nơi đến")
    if (!input.purpose?.trim()) throw invalid("Vui lòng nhập mục đích công tác")
  } else if (!reason) throw invalid("Vui lòng nhập lý do")
  const err = rangeError({ kind, from: fromDate, to: toDateStr, part, today })
  if (err) throw invalid(err)
  if (kind === "LEAVE" && !input.leaveType) throw invalid("Vui lòng chọn loại phép")
  return { kind, part, fromDate, toDate: toDateStr, reason, destination: input.destination?.trim() ?? "", purpose: input.purpose?.trim() ?? "" }
}

/**
 * API-029 / API-030 / API-031 (+ WFH) — tạo đơn "Chờ duyệt".
 * Khoá `users` của người tạo (§4.8) rồi kiểm trùng buổi với mọi đơn khác; EXCLUDE / unique một phần trong migration chặn lần nữa.
 */
export async function submitRequest(tx: Tx, actor: Actor, input: SubmitInput, today: string, options: Options = {}) {
  const opts = { now: options.now ?? new Date(), timeZone: options.timeZone ?? DEFAULT_TZ }
  const v = await validate(tx, input, today, opts, actor.id)
  assertPeriodOpen(v.kind === "CORRECTION" || v.kind === "OFFDAY" ? v.workDate : v.fromDate, today, "tạo")

  await lockUser(tx, actor.id)

  if (input.idempotencyKey) {
    const old = await model(tx, input.kind).findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: STATUS_SELECT })
    if (old) {
      if (old.userId !== actor.id) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
      return { id: old.id, status: old.status }
    }
  }
  const idempotencyKey = input.idempotencyKey ?? null
  let row: { id: string; status: RequestStatus }
  let after: Record<string, string | null>

  if (v.kind === "CORRECTION") {
    const pending = await tx.correctionRequest.count({ where: { userId: actor.id, workDate: toDate(v.workDate), status: "PENDING" } })
    if (pending) throw new AppError("REQUEST_OVERLAP", "Đã có đơn bù công đang chờ duyệt cho ngày này")
    row = await tx.correctionRequest.create({
      data: { userId: actor.id, workDate: toDate(v.workDate), requestedInAt: v.inAt, requestedOutAt: v.outAt, reason: v.reason, idempotencyKey },
      select: { id: true, status: true },
    })
    after = { workDate: v.workDate, requestedInAt: v.inAt?.toISOString() ?? null, requestedOutAt: v.outAt?.toISOString() ?? null, status: "PENDING" }
  } else if (v.kind === "OFFDAY") {
    // BR-038 — một đơn chờ / đã duyệt mỗi ngày (unique một phần trong migration chặn lần nữa)
    const active = await tx.offdayWorkRequest.count({ where: { userId: actor.id, workDate: toDate(v.workDate), status: { in: ACTIVE } } })
    if (active) throw new AppError("REQUEST_OVERLAP", "Đã có đơn làm ngày nghỉ đang chờ hoặc đã duyệt cho ngày này")
    row = await tx.offdayWorkRequest.create({
      data: { userId: actor.id, workDate: toDate(v.workDate), mode: v.mode, reason: v.reason, idempotencyKey },
      select: { id: true, status: true },
    })
    after = { workDate: v.workDate, mode: v.mode, status: "PENDING" }
  } else {
    const calendar = await calendarMap(tx, v.fromDate, v.toDate)
    if (!dateRange(v.fromDate, v.toDate).some((d) => isWorkday(d, calendar.get(d) ?? null))) {
      throw invalid("Khoảng ngày đã chọn không có ngày làm việc")
    }
    const mine = { from: v.fromDate, to: v.toDate, part: v.part }
    for (const r of await activeRequests(tx, actor.id, v.fromDate, v.toDate)) {
      // Cùng loại: EXCLUDE chặn mọi trùng ngày (kể cả sáng + chiều); khác loại: chỉ chặn khi trùng buổi (công tác = cả ngày)
      if (r.kind === v.kind || requestsOverlap(mine, r)) throw overlapError(r.kind)
    }
    const base = { userId: actor.id, fromDate: toDate(v.fromDate), toDate: toDate(v.toDate), idempotencyKey }
    const select = { id: true, status: true } as const
    if (v.kind === "LEAVE") row = await tx.leaveRequest.create({ data: { ...base, part: v.part, reason: v.reason, leaveType: input.leaveType! }, select })
    else if (v.kind === "WFH") row = await tx.wfhRequest.create({ data: { ...base, part: v.part, reason: v.reason }, select })
    else row = await tx.businessTripRequest.create({ data: { ...base, destination: v.destination, purpose: v.purpose }, select })
    after = {
      fromDate: v.fromDate, toDate: v.toDate, part: v.part, status: "PENDING",
      ...(v.kind === "LEAVE" ? { leaveType: input.leaveType ?? null } : {}), ...(v.kind === "TRIP" ? { destination: v.destination } : {}),
    }
  }

  await writeAudit(tx, { actorId: actor.id, action: `${AUDIT_TYPE[v.kind]}.create`, targetType: AUDIT_TYPE[v.kind], targetId: row.id, after })
  return row
}

async function loadRequest(client: Client, kind: RequestKind, id: string) {
  const row = await model(client, kind).findUnique({ where: { id }, select: STATUS_SELECT })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy đơn")
  return row
}

const notPending = () => new AppError("INVALID_STATE", "Đơn không còn ở trạng thái Chờ duyệt, vui lòng tải lại trang")

async function setStatus(tx: Tx, kind: RequestKind, id: string, where: { userId?: string }, data: Record<string, unknown>) {
  const { count } = await model(tx, kind).updateMany({ where: { id, status: "PENDING", ...where }, data })
  if (count !== 1) throw notPending()
}

/** API-032 cancelRequest — người tạo hủy đơn đang chờ. */
export async function cancelRequest(tx: Tx, actor: Actor, kind: RequestKind, id: string, today = localDate(new Date(), DEFAULT_TZ)) {
  const row = await loadRequest(tx, kind, id)
  if (row.userId !== actor.id) throw new AppError("FORBIDDEN", "Bạn chỉ hủy được đơn của mình")
  assertPeriodOpen(await firstDateOf(tx, kind, id), today, "hủy")
  await setStatus(tx, kind, id, { userId: actor.id }, { status: "CANCELLED" })
  await writeAudit(tx, {
    actorId: actor.id, action: `${AUDIT_TYPE[kind]}.cancel`, targetType: AUDIT_TYPE[kind], targetId: id,
    before: { status: "PENDING" }, after: { status: "CANCELLED" },
  })
  return { status: "CANCELLED" as const }
}

/**
 * FR-026 — đơn bù công được duyệt: chèn sự kiện `source = CORRECTION` theo giờ đề nghị, vô hiệu (`voided_at`) sự kiện
 * cùng chiều của ngày đó (không UPDATE giờ — ADR-012). Ngày bù: ký hiệu ·BC, không điểm hộp / dư công, giữ chuỗi trong hạn mức.
 */
async function applyCorrection(tx: Tx, actor: Actor, id: string) {
  const req = await tx.correctionRequest.findUniqueOrThrow({ where: { id } })
  const now = new Date()
  for (const [kind, at] of [["IN", req.requestedInAt], ["OUT", req.requestedOutAt]] as const) {
    if (!at) continue
    // Vô hiệu trước để giữ unique một-IN-mỗi-ngày (BR-006); OUT cũ bị thay để giờ ra đề nghị là lần ra cuối
    await tx.attendanceEvent.updateMany({
      where: { userId: req.userId, workDate: req.workDate, kind, voidedAt: null },
      data: { voidedAt: now, voidedById: actor.id },
    })
    await tx.attendanceEvent.create({
      data: { userId: req.userId, kind, occurredAt: at, source: "CORRECTION", createdById: actor.id, reason: req.reason, correctionRequestId: req.id },
    })
  }
  return req
}

/**
 * API-033 reviewRequest — quản lý trực tiếp duyệt / từ chối (BR-034 sửa 18/11/2026: người đang là `manager_id` ở một phân công của người tạo đơn — ADR-020;
 * HR không duyệt đơn — PO đổi 16/11/2026). BR-001 không tự duyệt, BR-027 từ chối phải có lý do.
 */
export async function reviewRequest(
  tx: Tx, actor: Actor, kind: RequestKind, id: string, decision: "APPROVE" | "REJECT", note?: string, options: Options & { today?: string } = {},
) {
  const row = await loadRequest(tx, kind, id)
  assertNotSelf(actor, row.userId)
  const reviewNote = note?.trim() || null
  if (decision === "REJECT" && !reviewNote) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do từ chối")
  if (row.status !== "PENDING") throw notPending()
  assertPeriodOpen(await firstDateOf(tx, kind, id), options.today ?? localDate(new Date(), options.timeZone ?? DEFAULT_TZ), "duyệt / từ chối")
  // Khoá người tạo đơn trước khi đọc quản lý: HR đổi quản lý cùng lúc thì một trong hai chờ (SCR-024 cũng khoá dòng này)
  await lockUser(tx, row.userId)
  const managed = await tx.employeeAssignment.count({ where: { userId: row.userId, managerId: actor.id } })
  if (!managed) throw new AppError("FORBIDDEN", "Chỉ quản lý trực tiếp của nhân viên này mới duyệt được đơn")
  const status = decision === "APPROVE" ? "APPROVED" : "REJECTED"
  await setStatus(tx, kind, id, {}, { status, reviewedById: actor.id, reviewedAt: new Date(), reviewNote })
  if (decision === "APPROVE" && kind === "CORRECTION") await applyCorrection(tx, actor, id)
  await writeAudit(tx, {
    actorId: actor.id, action: `${AUDIT_TYPE[kind]}.${decision === "APPROVE" ? "approve" : "reject"}`, targetType: AUDIT_TYPE[kind], targetId: id,
    before: { status: "PENDING" }, after: { status, userId: row.userId }, reason: reviewNote,
  })
  if (decision === "APPROVE") {
    // FR-016 — duyệt đơn ngày đã qua có thể nối lại chuỗi → trả mốc còn thiếu ngay (không chờ lần chấm ra kế tiếp)
    const timeZone = options.timeZone ?? DEFAULT_TZ
    const { payMilestones } = await import("@/features/rewards/streak")
    await payMilestones(tx, { userId: row.userId, today: options.today ?? localDate(new Date(), timeZone), timeZone })
  }
  return { status }
}

/** Đơn nghỉ / WFH / công tác đã duyệt của nhiều người trong [from, to] — cho tính công (FR-011). Key "userId|YYYY-MM-DD". */
export async function approvedDayParts(client: Client, userIds: string[], from: string, to: string) {
  const where = { userId: { in: userIds }, status: "APPROVED" as const, fromDate: { lte: toDate(to) }, toDate: { gte: toDate(from) } }
  const select = { userId: true, fromDate: true, toDate: true, part: true } as const
  const [leaves, wfhs, trips, offdays] = await Promise.all([
    client.leaveRequest.findMany({ where, select }),
    client.wfhRequest.findMany({ where, select }),
    client.businessTripRequest.findMany({ where, select: { userId: true, fromDate: true, toDate: true } }),
    client.offdayWorkRequest.findMany({
      where: { userId: { in: userIds }, status: "APPROVED", workDate: { gte: toDate(from), lte: toDate(to) } },
      select: { userId: true, workDate: true, mode: true },
    }),
  ])
  const offday = new Map<string, OffdayMode>(offdays.map((o) => [`${o.userId}|${toYmd(o.workDate)}`, o.mode]))
  const spread = (rows: { userId: string; fromDate: Date; toDate: Date; part?: DayPart }[]) => {
    const m = new Map<string, DayPart>()
    for (const r of rows) {
      const a = toYmd(r.fromDate) < from ? from : toYmd(r.fromDate)
      const b = toYmd(r.toDate) > to ? to : toYmd(r.toDate)
      for (const d of dateRange(a, b)) m.set(`${r.userId}|${d}`, r.part ?? "FULL")
    }
    return m
  }
  return { leave: spread(leaves), wfh: spread(wfhs), trip: new Set(spread(trips).keys()), offday }
}

/** Phần ngày WFH đã duyệt của một người vào một ngày (BR-033) — cho kiểm mạng khi chấm. */
export async function approvedWfhPart(client: Client, userId: string, date: string): Promise<DayPart | null> {
  const row = await client.wfhRequest.findFirst({
    where: { userId, status: "APPROVED", fromDate: { lte: toDate(date) }, toDate: { gte: toDate(date) } },
    select: { part: true },
  })
  return row?.part ?? null
}

export type RequestItem = {
  kind: RequestKind
  id: string
  user: { id: string; fullName: string; email: string }
  fromDate: string
  toDate: string
  part: DayPart
  leaveType: LeaveType | null
  /** Lý do (công tác: mục đích) */
  reason: string
  /** Công tác: nơi đến */
  destination: string | null
  /** Bù công: giờ đề nghị */
  requestedInAt: Date | null
  requestedOutAt: Date | null
  /** Làm ngày nghỉ: tính công / tăng ca (BR-038) */
  offdayMode: OffdayMode | null
  status: RequestStatus
  reviewNote: string | null
  reviewedAt: Date | null
  reviewedBy: string | null
  createdAt: Date
}

const COMMON_SELECT = {
  id: true, status: true, reviewNote: true, reviewedAt: true, createdAt: true,
  user: { select: { id: true, fullName: true, email: true } },
  reviewedBy: { select: { fullName: true } },
} as const

type Common = {
  id: string; status: RequestStatus; reviewNote: string | null; reviewedAt: Date | null; createdAt: Date
  user: { id: string; fullName: string; email: string }; reviewedBy: { fullName: string } | null
}

const toItem = (kind: RequestKind, r: Common, extra: Partial<RequestItem> & Pick<RequestItem, "fromDate" | "toDate" | "reason">): RequestItem => ({
  kind, id: r.id, user: r.user, part: "FULL", leaveType: null, destination: null, requestedInAt: null, requestedOutAt: null, offdayMode: null,
  status: r.status, reviewNote: r.reviewNote, reviewedAt: r.reviewedAt, reviewedBy: r.reviewedBy?.fullName ?? null, createdAt: r.createdAt,
  ...extra,
})

async function listAll(client: Client, where: object, orderBy: "asc" | "desc", take: number, kinds?: RequestKind[]) {
  const want = (k: RequestKind) => !kinds || kinds.includes(k)
  const args = { where, orderBy: { createdAt: orderBy }, take }
  const [leaves, wfhs, trips, corrections, offdays] = await Promise.all([
    want("LEAVE") ? client.leaveRequest.findMany({ ...args, select: { ...COMMON_SELECT, fromDate: true, toDate: true, part: true, reason: true, leaveType: true } }) : [],
    want("WFH") ? client.wfhRequest.findMany({ ...args, select: { ...COMMON_SELECT, fromDate: true, toDate: true, part: true, reason: true } }) : [],
    want("TRIP") ? client.businessTripRequest.findMany({ ...args, select: { ...COMMON_SELECT, fromDate: true, toDate: true, destination: true, purpose: true } }) : [],
    want("CORRECTION")
      ? client.correctionRequest.findMany({ ...args, select: { ...COMMON_SELECT, workDate: true, requestedInAt: true, requestedOutAt: true, reason: true } })
      : [],
    want("OFFDAY") ? client.offdayWorkRequest.findMany({ ...args, select: { ...COMMON_SELECT, workDate: true, mode: true, reason: true } }) : [],
  ])
  const all = [
    ...leaves.map((r) => toItem("LEAVE", r, { fromDate: toYmd(r.fromDate), toDate: toYmd(r.toDate), part: r.part, reason: r.reason, leaveType: r.leaveType })),
    ...wfhs.map((r) => toItem("WFH", r, { fromDate: toYmd(r.fromDate), toDate: toYmd(r.toDate), part: r.part, reason: r.reason })),
    ...trips.map((r) => toItem("TRIP", r, { fromDate: toYmd(r.fromDate), toDate: toYmd(r.toDate), reason: r.purpose, destination: r.destination })),
    ...corrections.map((r) =>
      toItem("CORRECTION", r, {
        fromDate: toYmd(r.workDate), toDate: toYmd(r.workDate), reason: r.reason, requestedInAt: r.requestedInAt, requestedOutAt: r.requestedOutAt,
      }),
    ),
    ...offdays.map((r) => toItem("OFFDAY", r, { fromDate: toYmd(r.workDate), toDate: toYmd(r.workDate), reason: r.reason, offdayMode: r.mode })),
  ]
  all.sort((a, b) => (orderBy === "asc" ? +a.createdAt - +b.createdAt : +b.createdAt - +a.createdAt))
  return all.slice(0, take)
}

/** API-035 listMyRequests — 50 đơn mới nhất của tôi. */
export const listMyRequests = (client: Client, userId: string) => listAll(client, { userId }, "desc", 50)

/** Phạm vi Team (BR-034, ADR-020): đơn của những người có ít nhất một phân công nhận `managerId` là quản lý trực tiếp. */
const team = (managerId: string) => ({ user: { assignments: { some: { managerId } } } })

/** API-034 listPendingRequests — hàng chờ của quản lý trực tiếp, cũ trước; lọc theo loại. */
export const listPendingRequests = (client: Client, managerId: string, kinds?: RequestKind[]) =>
  listAll(client, { status: "PENDING", ...team(managerId) }, "asc", 100, kinds)

/** Đơn của nhóm đã xử lý gần đây (đã duyệt / từ chối). */
export const listReviewedRequests = (client: Client, managerId: string) =>
  listAll(client, { status: { in: ["APPROVED", "REJECTED"] }, ...team(managerId) }, "desc", 30)

const ALL_KINDS: RequestKind[] = ["LEAVE", "WFH", "TRIP", "CORRECTION", "OFFDAY"]

/**
 * Phân trang trên 4 bảng đơn (quy ước `lib/pagination.ts`): đếm tổng từng bảng, lấy `skip + pageSize` dòng đầu của mỗi bảng theo
 * cùng thứ tự, trộn rồi cắt — đúng với mọi trang (dòng thứ k của danh sách gộp nằm trong k dòng đầu của bảng chứa nó).
 */
async function pageAll(client: Client, where: object, orderBy: "asc" | "desc", page: number, pageSize: number, kinds?: RequestKind[]): Promise<Paged<RequestItem>> {
  const counts = await Promise.all((kinds ?? ALL_KINDS).map((k) => model(client, k).count({ where })))
  const total = counts.reduce((a, b) => a + b, 0)
  const w = pageWindow(page, total, pageSize)
  const items = total ? (await listAll(client, where, orderBy, w.skip + pageSize, kinds)).slice(w.skip) : []
  return paged(items, total, w.page, pageSize)
}

/** SCR-008 — đơn của tôi, mới nhất trước, 10 đơn / trang. */
export const pageMyRequests = (client: Client, userId: string, page: number) => pageAll(client, { userId }, "desc", page, PAGE_SIZE.mobile)

/** SCR-012 — hàng chờ của quản lý trực tiếp (cũ trước) / đơn đã xử lý (mới trước), 20 đơn / trang. */
export const pagePendingRequests = (client: Client, managerId: string, page: number, kinds?: RequestKind[]) =>
  pageAll(client, { status: "PENDING", ...team(managerId) }, "asc", page, PAGE_SIZE.table, kinds)
export const pageReviewedRequests = (client: Client, managerId: string, page: number) =>
  pageAll(client, { status: { in: ["APPROVED", "REJECTED"] }, ...team(managerId) }, "desc", page, PAGE_SIZE.table)

/** Số đơn chờ quản lý này duyệt (menu). */
export async function countPendingRequests(client: Client, managerId: string) {
  const where = { status: "PENDING" as const, ...team(managerId) }
  const counts = await Promise.all(ALL_KINDS.map((k) => model(client, k).count({ where })))
  return counts.reduce((a, b) => a + b, 0)
}

/**
 * Người duyệt đơn của tôi (SCR-008) — quản lý trực tiếp ở phân công chính (nếu không có thì ở phân công khác). null: chưa được HR gán
 * quản lý, đơn vẫn gửi được và chờ tới khi có người duyệt. Mọi quản lý trực tiếp của các phân công đều duyệt được (BR-034).
 */
export async function approverOf(client: Client, userId: string) {
  const a = await client.employeeAssignment.findFirst({
    where: { userId, managerId: { not: null } },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    select: { manager: { select: { id: true, fullName: true } } },
  })
  return a?.manager ?? null
}
