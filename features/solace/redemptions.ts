import "server-only"
import { randomBytes, randomInt } from "node:crypto"
import QRCode from "qrcode"
import { balanceOf } from "@/features/rewards/ledger"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { lockUser, type Tx } from "@/lib/transaction"
import { vndPerPoint } from "./catalog"
import { DAILY_LIMIT, pointsFor, redeemError, VOUCHER_MINUTES } from "./engine"
import { PAGE_SIZE } from "@/lib/pagination"

/**
 * FR-040 — phiếu đổi quà (API-049 tạo, API-050 quầy xác nhận; BR-029). Phiếu giữ điểm 15 phút: khả dụng = số dư − điểm
 * các phiếu còn hạn. Quầy xác nhận mới ghi giao dịch REDEMPTION âm (cùng transaction, unique `redemption_id`).
 * Phiếu quá hạn được đánh dấu EXPIRED khi gặp (đọc ví, tạo phiếu, quét) — không cần cron.
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/** Điểm đang giữ cho phiếu còn hạn. */
export async function heldPoints(client: Client, userId: string, now = new Date()): Promise<number> {
  const [r, t] = await Promise.all([
    client.redemption.aggregate({ where: { userId, status: "HELD", expiresAt: { gt: now } }, _sum: { pointsSnapshot: true } }),
    // Ticket đổi điểm đang chờ Solace (PENDING) cũng giữ điểm, không hết hạn
    client.redemptionTicket.aggregate({ where: { userId, status: "PENDING" }, _sum: { totalPoints: true } }),
  ])
  return (r._sum.pointsSnapshot ?? 0) + (t._sum.totalPoints ?? 0)
}

/** Số dư + khả dụng (FR-019, BR-029). */
export async function pointsOf(client: Client, userId: string, now = new Date()) {
  const [balance, held] = await Promise.all([balanceOf(client, userId), heldPoints(client, userId, now)])
  return { balance, held, available: balance - held }
}

/** Đánh dấu phiếu đã quá hạn của một người (hoặc cả công ty khi không truyền userId). */
export async function expireStale(client: Client, userId?: string) {
  await client.redemption.updateMany({
    where: { status: "HELD", expiresAt: { lte: new Date() }, ...(userId ? { userId } : {}) },
    data: { status: "EXPIRED", closedAt: new Date() },
  })
}

const qrSvg = (token: string) => QRCode.toString(token, { type: "svg", margin: 1, errorCorrectionLevel: "M" })

export type Voucher = {
  id: string
  itemId: string
  itemName: string
  points: number
  status: "HELD" | "DELIVERED" | "EXPIRED" | "CANCELLED"
  shortCode: string
  expiresAt: string
  createdAt: string
  confirmedAt: string | null
  /** SVG mã QR — chỉ phiếu đang giữ */
  qrSvg: string | null
}

async function toVoucher(r: {
  id: string; itemId: string; itemName: string; pointsSnapshot: number; status: Voucher["status"]; shortCode: string; qrToken: string
  expiresAt: Date; createdAt: Date; confirmedAt: Date | null
}, now = new Date()): Promise<Voucher> {
  const status = r.status === "HELD" && r.expiresAt <= now ? "EXPIRED" : r.status
  return {
    id: r.id, itemId: r.itemId, itemName: r.itemName, points: r.pointsSnapshot, status, shortCode: r.shortCode,
    expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(), confirmedAt: r.confirmedAt?.toISOString() ?? null,
    qrSvg: status === "HELD" ? await qrSvg(r.qrToken) : null,
  }
}

/** Phiếu hôm nay của một người (SCR-010), mới nhất trước. */
export async function myVouchers(client: Client, userId: string, today: string): Promise<Voucher[]> {
  const rows = await client.redemption.findMany({ where: { userId, localDate: toDate(today) }, orderBy: { createdAt: "desc" } })
  return Promise.all(rows.map((r) => toVoucher(r)))
}

/** Phiếu đang giữ + đã giao hôm nay (hạn mức 2/ngày). */
async function usedToday(client: Client, userId: string, today: string) {
  return client.redemption.count({
    where: { userId, localDate: toDate(today), OR: [{ status: "DELIVERED" }, { status: "HELD", expiresAt: { gt: new Date() } }] },
  })
}

/** 6 chữ số chưa trùng phiếu đang giữ (unique một phần chặn tranh chấp còn sót). */
async function freshShortCode(tx: Tx) {
  for (let i = 0; i < 20; i++) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
    if (!(await tx.redemption.findFirst({ where: { shortCode: code, status: "HELD" }, select: { id: true } }))) return code
  }
  throw new AppError("CONFLICT", "Không tạo được mã phiếu, vui lòng thử lại")
}

/** API-049 createRedemption — Owner (PER-018). Khoá `users` (ADR-008): kiểm khả dụng, hạn mức ngày, món còn hàng. */
export async function createRedemption(tx: Tx, actor: { id: string }, input: { itemId: string; idempotencyKey: string }, today: string) {
  await lockUser(tx, actor.id)
  const existing = await tx.redemption.findUnique({ where: { idempotencyKey: input.idempotencyKey } })
  if (existing) {
    if (existing.userId !== actor.id) throw new AppError("CONFLICT", "Yêu cầu không hợp lệ, vui lòng thử lại")
    return toVoucher(existing)
  }
  await expireStale(tx, actor.id)
  const item = await tx.solaceItem.findUnique({ where: { id: input.itemId } })
  if (!item) throw new AppError("NOT_FOUND", "Không tìm thấy món")
  const points = pointsFor(item.priceVnd, await vndPerPoint(tx, today))
  const [{ available }, used] = await Promise.all([pointsOf(tx, actor.id), usedToday(tx, actor.id, today)])
  const err = redeemError({ item, points, available, usedToday: used })
  if (err) throw new AppError(err.code, err.message)

  const row = await tx.redemption.create({
    data: {
      userId: actor.id, itemId: item.id, itemName: item.name, priceVndSnapshot: item.priceVnd, pointsSnapshot: points,
      qrToken: randomBytes(18).toString("base64url"), shortCode: await freshShortCode(tx),
      expiresAt: new Date(Date.now() + VOUCHER_MINUTES * 60_000), idempotencyKey: input.idempotencyKey,
    },
  })
  return toVoucher(row)
}

/** Nhân viên tự huỷ phiếu đang giữ → trả điểm ngay [Giả định — thêm ngoài BRD]. */
export async function cancelRedemption(tx: Tx, actor: { id: string }, id: string) {
  await lockUser(tx, actor.id)
  const r = await tx.redemption.updateMany({ where: { id, userId: actor.id, status: "HELD" }, data: { status: "CANCELLED", closedAt: new Date() } })
  if (r.count !== 1) throw new AppError("INVALID_STATE", "Phiếu không còn ở trạng thái đang giữ")
  return { ok: true as const }
}

/** Quầy nhập mã: QR (token), 6 chữ số, hoặc id phiếu (đọc lại sau khi bấm Đã giao). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const byCode = (code: string) =>
  /^\d{6}$/.test(code) ? { shortCode: code, status: "HELD" as const } : UUID.test(code) ? { id: code } : { qrToken: code }

export type CounterView = {
  id: string
  status: Voucher["status"]
  itemName: string
  points: number
  priceVnd: number
  person: string
  expiresAt: string
  confirmedAt: string | null
  confirmedBy: string | null
}

async function findForCounter(client: Client, code: string) {
  const key = code.trim()
  if (!key || key.length > 64) return null
  // Mã 6 số chỉ tìm phiếu đang giữ; không thấy thì tìm phiếu gần nhất cùng mã hôm nay để báo đúng trạng thái
  return (
    (await client.redemption.findFirst({ where: byCode(key), include: { user: { select: { fullName: true } }, confirmedBy: { select: { fullName: true } } } })) ??
    (/^\d{6}$/.test(key)
      ? await client.redemption.findFirst({
          where: { shortCode: key }, orderBy: { createdAt: "desc" },
          include: { user: { select: { fullName: true } }, confirmedBy: { select: { fullName: true } } },
        })
      : null)
  )
}

function counterView(r: NonNullable<Awaited<ReturnType<typeof findForCounter>>>, now = new Date()): CounterView {
  return {
    id: r.id, status: r.status === "HELD" && r.expiresAt <= now ? "EXPIRED" : r.status, itemName: r.itemName, points: r.pointsSnapshot,
    priceVnd: r.priceVndSnapshot, person: r.user.fullName, expiresAt: r.expiresAt.toISOString(),
    confirmedAt: r.confirmedAt?.toISOString() ?? null, confirmedBy: r.confirmedBy?.fullName ?? null,
  }
}

/** Quầy quét / gõ mã → xem phiếu trước khi bấm "Đã giao" (PER-018). */
export async function lookupRedemption(client: Client, code: string): Promise<CounterView> {
  const r = await findForCounter(client, code)
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu — kiểm tra lại mã")
  return counterView(r)
}

/**
 * API-050 confirmRedemption — Nhân viên Solace (PER-018). `HELD → DELIVERED` có điều kiện còn hạn, chèn giao dịch REDEMPTION
 * âm cùng transaction. Đã giao → VOUCHER_USED "Phiếu đã dùng" (AC-119); quá hạn → VOUCHER_EXPIRED; quầy không xác nhận
 * phiếu của chính mình (BR-001).
 */
export async function confirmRedemption(tx: Tx, actor: { id: string }, id: string): Promise<CounterView> {
  const r = await tx.redemption.findUnique({ where: { id }, select: { userId: true } })
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu")
  if (actor.id === r.userId) throw new AppError("SELF_ACTION_FORBIDDEN", "Không tự xác nhận phiếu của chính mình — nhờ người khác ở quầy")
  await lockUser(tx, r.userId) // ghi điểm luôn khoá người (ADR-008)
  const now = new Date()
  const updated = await tx.redemption.updateMany({
    where: { id, status: "HELD", expiresAt: { gt: now } },
    data: { status: "DELIVERED", confirmedById: actor.id, confirmedAt: now, closedAt: now },
  })
  const row = await tx.redemption.findUniqueOrThrow({ where: { id }, include: { user: { select: { fullName: true } }, confirmedBy: { select: { fullName: true } } } })
  if (updated.count !== 1) {
    if (row.status === "DELIVERED") throw new AppError("VOUCHER_USED", "Phiếu đã dùng")
    if (row.status === "CANCELLED") throw new AppError("VOUCHER_CANCELLED", "Phiếu đã bị huỷ")
    throw new AppError("VOUCHER_EXPIRED", "Phiếu đã hết hạn — nhờ người đổi tạo phiếu mới")
  }
  await tx.pointTransaction.create({
    data: { userId: row.userId, amount: -row.pointsSnapshot, source: "REDEMPTION", redemptionId: row.id, reason: `Đổi quà: ${row.itemName}`, createdById: actor.id },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "redemption.confirm", targetType: "redemption", targetId: row.id,
    before: { status: "HELD" }, after: { status: "DELIVERED", points: row.pointsSnapshot, item: row.itemName },
  })
  return counterView(row, now)
}

/** Số phiếu + tổng điểm đã giao hôm nay (tiêu đề và phân trang SCR-022). */
export async function deliveredTodayStats(client: Client, today: string) {
  const r = await client.redemption.aggregate({
    where: { status: "DELIVERED", localDate: toDate(today) }, _count: { _all: true }, _sum: { pointsSnapshot: true },
  })
  return { count: r._count._all, points: r._sum.pointsSnapshot ?? 0 }
}

/** Phiếu quầy đã giao hôm nay (SCR-022), mới nhất trước, 20 phiếu / trang (lib/pagination.ts). */
export async function deliveredToday(client: Client, today: string, page = 1) {
  const rows = await client.redemption.findMany({
    where: { status: "DELIVERED", localDate: toDate(today) }, orderBy: { confirmedAt: "desc" },
    skip: (page - 1) * PAGE_SIZE.table, take: PAGE_SIZE.table,
    include: { user: { select: { fullName: true } } },
  })
  return rows.map((r) => ({ id: r.id, itemName: r.itemName, points: r.pointsSnapshot, person: r.user.fullName, confirmedAt: r.confirmedAt!.toISOString() }))
}

export { DAILY_LIMIT, VOUCHER_MINUTES }
