import "server-only"
import { calendarMap } from "@/features/attendance/calendar"
import { addDays, isWorkday } from "@/features/attendance/engine/workday"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { LeaveType, RequestStatus } from "@/lib/generated/prisma/client"
import { assertNotSelf } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"
import { rangeError, requestsOverlap, type DayPart, type RequestKind } from "./engine/requests"

/**
 * MOD-03 — đơn nghỉ phép (FR-033, BR-025, M9-01) và đơn làm việc tại nhà (BR-033, M9-07) + khung chung:
 * hủy (API-032), HR duyệt / từ chối (API-033, BR-001, BR-027), hàng chờ (API-034), đơn của tôi (API-035).
 * Mỗi hàm ghi chạy trong transaction do action mở; công / chuỗi tự tính lại khi đọc (ADR-007).
 */

type Client = Tx | typeof db
type Actor = { id: string }

const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)
const ACTIVE: RequestStatus[] = ["PENDING", "APPROVED"]

function dateRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d)
  return out
}

export const KIND_LABEL: Record<RequestKind, string> = { LEAVE: "Nghỉ phép", WFH: "Làm việc tại nhà" }
const AUDIT_TYPE: Record<RequestKind, string> = { LEAVE: "leave_request", WFH: "wfh_request" }

export type SubmitInput = {
  kind: RequestKind
  fromDate: string
  toDate: string
  part: DayPart
  leaveType?: LeaveType
  reason: string
  idempotencyKey?: string
}

const overlapError = (other: RequestKind) =>
  new AppError("REQUEST_OVERLAP", `Trùng ngày với một đơn ${KIND_LABEL[other].toLowerCase()} đang chờ hoặc đã duyệt`)

/** Đơn đang chờ / đã duyệt của người này giao với [from, to] — cả hai loại. */
async function activeRequests(client: Client, userId: string, from: string, to: string) {
  const where = { userId, status: { in: ACTIVE }, fromDate: { lte: toDate(to) }, toDate: { gte: toDate(from) } }
  const select = { id: true, fromDate: true, toDate: true, part: true } as const
  const [leaves, wfhs] = await Promise.all([client.leaveRequest.findMany({ where, select }), client.wfhRequest.findMany({ where, select })])
  const map = (kind: RequestKind) => (r: { id: string; fromDate: Date; toDate: Date; part: DayPart }) => ({
    kind, id: r.id, from: toYmd(r.fromDate), to: toYmd(r.toDate), part: r.part,
  })
  return [...leaves.map(map("LEAVE")), ...wfhs.map(map("WFH"))]
}

/**
 * API-030 submitLeaveRequest / submitWfhRequest — tạo đơn "Chờ duyệt".
 * Khoá `users` của người tạo (§4.8) rồi kiểm trùng buổi với mọi đơn khác; EXCLUDE trong migration chặn lần nữa (cùng bảng).
 */
export async function submitRequest(tx: Tx, actor: Actor, input: SubmitInput, today: string) {
  const reason = input.reason.trim()
  if (!reason) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập lý do")
  const err = rangeError({ kind: input.kind, from: input.fromDate, to: input.toDate, part: input.part, today })
  if (err) throw new AppError("VALIDATION_ERROR", err)
  if (input.kind === "LEAVE" && !input.leaveType) throw new AppError("VALIDATION_ERROR", "Vui lòng chọn loại phép")

  await lockUser(tx, actor.id)

  if (input.idempotencyKey) {
    const where = { idempotencyKey: input.idempotencyKey }
    const old = input.kind === "LEAVE" ? await tx.leaveRequest.findUnique({ where }) : await tx.wfhRequest.findUnique({ where })
    if (old) {
      if (old.userId !== actor.id) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
      return { id: old.id, status: old.status }
    }
  }

  const calendar = await calendarMap(tx, input.fromDate, input.toDate)
  if (!dateRange(input.fromDate, input.toDate).some((d) => isWorkday(d, calendar.get(d) ?? null))) {
    throw new AppError("VALIDATION_ERROR", "Khoảng ngày đã chọn không có ngày làm việc")
  }

  const mine = { from: input.fromDate, to: input.toDate, part: input.part }
  for (const r of await activeRequests(tx, actor.id, input.fromDate, input.toDate)) {
    // Cùng loại: EXCLUDE chặn mọi trùng ngày (kể cả sáng + chiều); khác loại: chỉ chặn khi trùng buổi
    if (r.kind === input.kind || requestsOverlap(mine, r)) throw overlapError(r.kind)
  }

  const data = {
    userId: actor.id, fromDate: toDate(input.fromDate), toDate: toDate(input.toDate), part: input.part, reason,
    idempotencyKey: input.idempotencyKey ?? null,
  }
  const row =
    input.kind === "LEAVE"
      ? await tx.leaveRequest.create({ data: { ...data, leaveType: input.leaveType! }, select: { id: true, status: true } })
      : await tx.wfhRequest.create({ data, select: { id: true, status: true } })

  await writeAudit(tx, {
    actorId: actor.id, action: `${AUDIT_TYPE[input.kind]}.create`, targetType: AUDIT_TYPE[input.kind], targetId: row.id,
    after: { fromDate: input.fromDate, toDate: input.toDate, part: input.part, leaveType: input.leaveType ?? null, status: "PENDING" },
  })
  return row
}

async function loadRequest(tx: Tx, kind: RequestKind, id: string) {
  const select = { id: true, userId: true, status: true, fromDate: true, toDate: true, part: true } as const
  const row = kind === "LEAVE" ? await tx.leaveRequest.findUnique({ where: { id }, select }) : await tx.wfhRequest.findUnique({ where: { id }, select })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy đơn")
  return row
}

const notPending = () => new AppError("INVALID_STATE", "Đơn không còn ở trạng thái Chờ duyệt, vui lòng tải lại trang")

async function setStatus(tx: Tx, kind: RequestKind, id: string, where: { userId?: string }, data: Record<string, unknown>) {
  const w = { id, status: "PENDING" as const, ...where }
  const { count } = kind === "LEAVE" ? await tx.leaveRequest.updateMany({ where: w, data }) : await tx.wfhRequest.updateMany({ where: w, data })
  if (count !== 1) throw notPending()
}

/** API-032 cancelRequest — người tạo hủy đơn đang chờ. */
export async function cancelRequest(tx: Tx, actor: Actor, kind: RequestKind, id: string) {
  const row = await loadRequest(tx, kind, id)
  if (row.userId !== actor.id) throw new AppError("FORBIDDEN", "Bạn chỉ hủy được đơn của mình")
  await setStatus(tx, kind, id, { userId: actor.id }, { status: "CANCELLED" })
  await writeAudit(tx, {
    actorId: actor.id, action: `${AUDIT_TYPE[kind]}.cancel`, targetType: AUDIT_TYPE[kind], targetId: id,
    before: { status: "PENDING" }, after: { status: "CANCELLED" },
  })
  return { status: "CANCELLED" as const }
}

/** API-033 reviewRequest — HR duyệt / từ chối (BR-001 không tự duyệt, BR-027 từ chối phải có lý do). */
export async function reviewRequest(tx: Tx, actor: Actor, kind: RequestKind, id: string, decision: "APPROVE" | "REJECT", note?: string) {
  const row = await loadRequest(tx, kind, id)
  assertNotSelf(actor, row.userId)
  const reviewNote = note?.trim() || null
  if (decision === "REJECT" && !reviewNote) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do từ chối")
  if (row.status !== "PENDING") throw notPending()
  await lockUser(tx, row.userId)
  const status = decision === "APPROVE" ? "APPROVED" : "REJECTED"
  await setStatus(tx, kind, id, {}, { status, reviewedById: actor.id, reviewedAt: new Date(), reviewNote })
  await writeAudit(tx, {
    actorId: actor.id, action: `${AUDIT_TYPE[kind]}.${decision === "APPROVE" ? "approve" : "reject"}`, targetType: AUDIT_TYPE[kind], targetId: id,
    before: { status: "PENDING" }, after: { status, userId: row.userId }, reason: reviewNote,
  })
  return { status }
}

/** Đơn nghỉ / WFH đã duyệt của nhiều người trong [from, to] — cho tính công (FR-011). Key "userId|YYYY-MM-DD". */
export async function approvedDayParts(client: Client, userIds: string[], from: string, to: string) {
  const where = { userId: { in: userIds }, status: "APPROVED" as const, fromDate: { lte: toDate(to) }, toDate: { gte: toDate(from) } }
  const select = { userId: true, fromDate: true, toDate: true, part: true } as const
  const [leaves, wfhs] = await Promise.all([client.leaveRequest.findMany({ where, select }), client.wfhRequest.findMany({ where, select })])
  const spread = (rows: typeof leaves) => {
    const m = new Map<string, DayPart>()
    for (const r of rows) {
      const a = toYmd(r.fromDate) < from ? from : toYmd(r.fromDate)
      const b = toYmd(r.toDate) > to ? to : toYmd(r.toDate)
      for (const d of dateRange(a, b)) m.set(`${r.userId}|${d}`, r.part)
    }
    return m
  }
  return { leave: spread(leaves), wfh: spread(wfhs) }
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
  reason: string
  status: RequestStatus
  reviewNote: string | null
  reviewedAt: Date | null
  reviewedBy: string | null
  createdAt: Date
}

const ITEM_SELECT = {
  id: true, fromDate: true, toDate: true, part: true, reason: true, status: true, reviewNote: true, reviewedAt: true, createdAt: true,
  user: { select: { id: true, fullName: true, email: true } },
  reviewedBy: { select: { fullName: true } },
} as const

type Row = {
  id: string; fromDate: Date; toDate: Date; part: DayPart; reason: string; status: RequestStatus; reviewNote: string | null
  reviewedAt: Date | null; createdAt: Date; user: { id: string; fullName: string; email: string }; reviewedBy: { fullName: string } | null
  leaveType?: LeaveType
}

const toItem = (kind: RequestKind) => (r: Row): RequestItem => ({
  kind, id: r.id, user: r.user, fromDate: toYmd(r.fromDate), toDate: toYmd(r.toDate), part: r.part, leaveType: r.leaveType ?? null,
  reason: r.reason, status: r.status, reviewNote: r.reviewNote, reviewedAt: r.reviewedAt, reviewedBy: r.reviewedBy?.fullName ?? null,
  createdAt: r.createdAt,
})

async function listBoth(client: Client, where: object, orderBy: "asc" | "desc", take: number) {
  const [leaves, wfhs] = await Promise.all([
    client.leaveRequest.findMany({ where, select: { ...ITEM_SELECT, leaveType: true }, orderBy: { createdAt: orderBy }, take }),
    client.wfhRequest.findMany({ where, select: ITEM_SELECT, orderBy: { createdAt: orderBy }, take }),
  ])
  const all = [...leaves.map(toItem("LEAVE")), ...wfhs.map(toItem("WFH"))]
  all.sort((a, b) => (orderBy === "asc" ? +a.createdAt - +b.createdAt : +b.createdAt - +a.createdAt))
  return all.slice(0, take)
}

/** API-035 listMyRequests — 50 đơn mới nhất của tôi. */
export const listMyRequests = (client: Client, userId: string) => listBoth(client, { userId }, "desc", 50)

/** API-034 listPendingRequests — hàng chờ HR, cũ trước. */
export const listPendingRequests = (client: Client) => listBoth(client, { status: "PENDING" }, "asc", 100)

/** Đơn HR xử lý gần đây (đã duyệt / từ chối). */
export const listReviewedRequests = (client: Client) => listBoth(client, { status: { in: ["APPROVED", "REJECTED"] } }, "desc", 30)

/** Số đơn chờ duyệt (menu HR). */
export async function countPendingRequests(client: Client) {
  const [a, b] = await Promise.all([client.leaveRequest.count({ where: { status: "PENDING" } }), client.wfhRequest.count({ where: { status: "PENDING" } })])
  return a + b
}
