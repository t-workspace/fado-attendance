import "server-only"
import { randomInt } from "node:crypto"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { assertNotSelf } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"
import { balanceOf } from "@/features/rewards/ledger"
import { vndPerPoint } from "./catalog"
import { pointsFor, ticketLinesError, MAX_LINE_QTY, MAX_TICKET_QTY } from "./engine"
import { heldPoints } from "./redemptions"

/**
 * Ticket đổi điểm (workflow quầy Solace). Nhân viên chọn món + số lượng → Ticket PENDING, điểm bị GIỮ (khả dụng = số dư −
 * điểm các Ticket PENDING). Solace giao hàng rồi bấm Xác nhận → CONFIRMED + ghi giao dịch REDEMPTION âm (unique `ticket_id`,
 * chống trừ hai lần). Từ chối (bắt buộc lý do) → REJECTED, huỷ (chỉ khi PENDING) → CANCELLED: giải phóng điểm giữ, không ghi sổ.
 * Mọi chuyển trạng thái là `updateMany WHERE status = 'PENDING'` trong transaction có khoá người (ADR-008): bấm lặp lại không trừ lại.
 */

type Client = Tx | typeof db
export type TicketStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED"

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // bỏ I, O, 0, 1 cho dễ đọc
const newCode = () => "DD-" + Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")

export type TicketView = {
  id: string
  code: string
  status: TicketStatus
  totalPoints: number
  rejectReason: string | null
  person: string
  handledBy: string | null
  handledAt: string | null
  createdAt: string
  lines: { itemName: string; quantity: number; unitPoints: number; priceVnd: number }[]
}

const include = {
  user: { select: { fullName: true } },
  handledBy: { select: { fullName: true } },
  lines: { orderBy: { itemName: "asc" as const } },
}

type Row = Awaited<ReturnType<typeof loadRow>>
const loadRow = (client: Client, id: string) => client.redemptionTicket.findUniqueOrThrow({ where: { id }, include })

function view(r: NonNullable<Row>): TicketView {
  return {
    id: r.id, code: r.code, status: r.status, totalPoints: r.totalPoints, rejectReason: r.rejectReason, person: r.user.fullName,
    handledBy: r.handledBy?.fullName ?? null, handledAt: r.handledAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString(),
    lines: r.lines.map((l) => ({ itemName: l.itemName, quantity: l.quantity, unitPoints: l.unitPoints, priceVnd: l.priceVndSnapshot })),
  }
}

/** Tạo Ticket PENDING + giữ điểm — chủ Ticket (mọi nhân viên). Idempotent theo `idempotencyKey`. */
export async function createTicket(
  tx: Tx,
  actor: { id: string },
  input: { items: { itemId: string; quantity: number }[]; idempotencyKey: string },
  today: string,
): Promise<TicketView> {
  await lockUser(tx, actor.id)
  const existing = await tx.redemptionTicket.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include })
  if (existing) {
    if (existing.userId !== actor.id) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
    return view(existing)
  }

  // Gộp dòng trùng món
  const merged = new Map<string, number>()
  for (const i of input.items) merged.set(i.itemId, (merged.get(i.itemId) ?? 0) + i.quantity)
  const lineErr = ticketLinesError([...merged.values()])
  if (lineErr) throw new AppError("VALIDATION_ERROR", lineErr)

  const items = await tx.solaceItem.findMany({ where: { id: { in: [...merged.keys()] } } })
  if (items.length !== merged.size) throw new AppError("NOT_FOUND", "Có món không còn trong danh mục")
  const rate = await vndPerPoint(tx, today)
  const lines = items.map((item) => {
    if (!item.active || item.isAddon) throw new AppError("ITEM_UNAVAILABLE", `${item.name} không đổi bằng điểm`)
    if (item.availability !== "AVAILABLE") throw new AppError("ITEM_UNAVAILABLE", `${item.name} đang tạm hết`)
    return { itemId: item.id, itemName: item.name, priceVndSnapshot: item.priceVnd, unitPoints: pointsFor(item.priceVnd, rate), quantity: merged.get(item.id)! }
  })
  const totalPoints = lines.reduce((s, l) => s + l.unitPoints * l.quantity, 0)

  const [balance, held] = await Promise.all([balanceOf(tx, actor.id), heldPoints(tx, actor.id)])
  if (balance - held < totalPoints) {
    throw new AppError("INSUFFICIENT_POINTS", `Chưa đủ điểm — cần ${totalPoints}, khả dụng ${Math.max(0, balance - held)}`)
  }

  let code = newCode()
  for (let i = 0; i < 10 && (await tx.redemptionTicket.findUnique({ where: { code }, select: { id: true } })); i++) code = newCode()
  const row = await tx.redemptionTicket.create({
    data: { code, userId: actor.id, totalPoints, idempotencyKey: input.idempotencyKey, lines: { create: lines } },
    include,
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "redemption_ticket.create", targetType: "redemption_ticket", targetId: row.id,
    after: { code, totalPoints, items: lines.map((l) => `${l.itemName} x${l.quantity}`) },
  })
  return view(row)
}

/** Nhân viên huỷ — chỉ chủ Ticket, chỉ khi còn PENDING; điểm giữ được hoàn lại (không còn tính vào điểm giữ). */
export async function cancelTicket(tx: Tx, actor: { id: string }, id: string): Promise<TicketView> {
  await lockUser(tx, actor.id)
  const r = await tx.redemptionTicket.updateMany({
    where: { id, userId: actor.id, status: "PENDING" },
    data: { status: "CANCELLED", handledAt: new Date() },
  })
  if (r.count !== 1) {
    const t = await tx.redemptionTicket.findFirst({ where: { id, userId: actor.id }, select: { status: true } })
    if (!t) throw new AppError("NOT_FOUND", "Không tìm thấy yêu cầu")
    throw new AppError("INVALID_STATE", "Chỉ huỷ được yêu cầu đang chờ xác nhận — yêu cầu này đã được xử lý")
  }
  const row = await loadRow(tx, id)
  await writeAudit(tx, {
    actorId: actor.id, action: "redemption_ticket.cancel", targetType: "redemption_ticket", targetId: id,
    before: { status: "PENDING" }, after: { status: "CANCELLED", code: row.code },
  })
  return view(row)
}

async function owner(tx: Tx, id: string) {
  const t = await tx.redemptionTicket.findUnique({ where: { id }, select: { userId: true } })
  if (!t) throw new AppError("NOT_FOUND", "Không tìm thấy Ticket")
  return t.userId
}

function notPending(status: TicketStatus): never {
  const msg: Record<TicketStatus, string> = {
    PENDING: "Ticket không thể xử lý",
    CONFIRMED: "Ticket đã được xác nhận trước đó — không trừ điểm lần nữa",
    REJECTED: "Ticket đã bị từ chối trước đó",
    CANCELLED: "Nhân viên đã huỷ Ticket này",
  }
  throw new AppError("TICKET_ALREADY_HANDLED", msg[status])
}

/**
 * Solace xác nhận đã giao: PENDING → CONFIRMED và ghi giao dịch REDEMPTION âm cùng transaction. Bấm lại / hai người bấm
 * cùng lúc: chỉ lần thắng `updateMany` ghi sổ; DB còn unique `point_transactions.ticket_id`. Không tự xác nhận Ticket của mình.
 */
export async function confirmTicket(tx: Tx, actor: { id: string }, id: string): Promise<TicketView> {
  const userId = await owner(tx, id)
  assertNotSelf(actor, userId)
  await lockUser(tx, userId)
  const now = new Date()
  const updated = await tx.redemptionTicket.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "CONFIRMED", handledById: actor.id, handledAt: now },
  })
  const row = await loadRow(tx, id)
  if (updated.count !== 1) notPending(row.status)
  if ((await balanceOf(tx, userId)) < row.totalPoints) throw new AppError("INSUFFICIENT_POINTS", "Số dư của nhân viên không đủ để trừ")
  await tx.pointTransaction.create({
    data: {
      userId, amount: -row.totalPoints, source: "REDEMPTION", ticketId: id, createdById: actor.id,
      reason: `Đổi điểm ${row.code}: ${row.lines.map((l) => `${l.itemName} x${l.quantity}`).join(", ")}`.slice(0, 500),
    },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "redemption_ticket.confirm", targetType: "redemption_ticket", targetId: id,
    before: { status: "PENDING" }, after: { status: "CONFIRMED", code: row.code, points: row.totalPoints },
  })
  return view(row)
}

/** Solace từ chối — lý do bắt buộc; điểm giữ được giải phóng (không ghi sổ). */
export async function rejectTicket(tx: Tx, actor: { id: string }, id: string, reason: string): Promise<TicketView> {
  const text = reason.trim()
  if (!text) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập lý do từ chối")
  if (text.length > 500) throw new AppError("VALIDATION_ERROR", "Lý do tối đa 500 ký tự")
  const userId = await owner(tx, id)
  assertNotSelf(actor, userId)
  await lockUser(tx, userId)
  const updated = await tx.redemptionTicket.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "REJECTED", rejectReason: text, handledById: actor.id, handledAt: new Date() },
  })
  const row = await loadRow(tx, id)
  if (updated.count !== 1) notPending(row.status)
  await writeAudit(tx, {
    actorId: actor.id, action: "redemption_ticket.reject", targetType: "redemption_ticket", targetId: id,
    before: { status: "PENDING" }, after: { status: "REJECTED", code: row.code, reason: text },
  })
  return view(row)
}

// ===== Đọc =====

/** Ticket của một nhân viên (Lịch sử đổi điểm), mới nhất trước. */
export async function myTickets(client: Client, userId: string, opts: { status?: TicketStatus; skip?: number; take?: number } = {}) {
  const where = { userId, ...(opts.status ? { status: opts.status } : {}) }
  const [total, rows] = await Promise.all([
    client.redemptionTicket.count({ where }),
    client.redemptionTicket.findMany({ where, orderBy: { createdAt: "desc" }, skip: opts.skip, take: opts.take, include }),
  ])
  return { total, items: rows.map(view) }
}

/** Danh sách Ticket cho Solace theo trạng thái; tìm theo mã Ticket hoặc tên nhân viên. Chờ xác nhận: cũ nhất trước (xử lý theo thứ tự). */
export async function listTickets(client: Client, opts: { status: TicketStatus; q?: string; skip?: number; take?: number }) {
  const q = opts.q?.trim()
  const where = {
    status: opts.status,
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" as const } }, { user: { fullName: { contains: q, mode: "insensitive" as const } } }] } : {}),
  }
  const [total, rows] = await Promise.all([
    client.redemptionTicket.count({ where }),
    client.redemptionTicket.findMany({
      where, include, skip: opts.skip, take: opts.take,
      orderBy: opts.status === "PENDING" ? { createdAt: "asc" } : { handledAt: "desc" },
    }),
  ])
  return { total, items: rows.map(view) }
}

/** Đếm theo trạng thái (tab Chờ xác nhận / Đã xác nhận / Đã từ chối). */
export async function ticketCounts(client: Client): Promise<Record<TicketStatus, number>> {
  const g = await client.redemptionTicket.groupBy({ by: ["status"], _count: { _all: true } })
  const out: Record<TicketStatus, number> = { PENDING: 0, CONFIRMED: 0, REJECTED: 0, CANCELLED: 0 }
  for (const r of g) out[r.status] = r._count._all
  return out
}

export { MAX_LINE_QTY, MAX_TICKET_QTY }
