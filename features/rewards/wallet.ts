import "server-only"
import { isYmd } from "@/features/attendance/engine/workday"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { can } from "@/lib/permissions"
import { type SessionUser } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"
import { heldPoints } from "@/features/solace/redemptions"
import { balanceOf } from "./ledger"

/**
 * FR-019 — ví điểm (API-036 đọc, API-040 HR điều chỉnh tay). Số dư = tổng sổ cái (ADR-007); khả dụng = số dư − điểm đang giữ
 * cho phiếu đổi quà còn hạn (M10-02, BR-029).
 */

type Client = Tx | typeof db
/** 10 dòng mỗi trang — vừa một màn hình điện thoại (PO 16/11) */
export const WALLET_PAGE_SIZE = 10
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/** BR-032, PER-012 — nhân viên chỉ xem ví của mình; HR xem mọi người (AC-068: gọi ví người khác → 403). */
export function assertCanViewWallet(actor: Pick<SessionUser, "id" | "permissions">, userId: string) {
  if (actor.id !== userId && !can(actor, "timesheet.detail")) throw new AppError("FORBIDDEN", "Bạn không có quyền xem ví của người khác")
}

export async function getWallet(client: Client, actor: Pick<SessionUser, "id" | "permissions">, input: { userId: string; page: number }) {
  assertCanViewWallet(actor, input.userId)
  const page = Math.max(1, Math.floor(input.page) || 1)
  const [balance, held, total, history] = await Promise.all([
    balanceOf(client, input.userId),
    heldPoints(client, input.userId),
    client.pointTransaction.count({ where: { userId: input.userId } }),
    client.pointTransaction.findMany({
      where: { userId: input.userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * WALLET_PAGE_SIZE,
      take: WALLET_PAGE_SIZE,
      select: {
        id: true, amount: true, source: true, workDate: true, streakLevel: true, periodMonth: true, reason: true, createdAt: true,
        createdBy: { select: { fullName: true } },
      },
    }),
  ])
  return {
    balance,
    available: balance - held,
    held,
    total,
    page,
    pageSize: WALLET_PAGE_SIZE,
    pages: Math.max(1, Math.ceil(total / WALLET_PAGE_SIZE)),
    history: history.map((h) => ({
      ...h,
      workDate: h.workDate ? h.workDate.toISOString().slice(0, 10) : null,
      periodMonth: h.periodMonth ? h.periodMonth.toISOString().slice(0, 10) : null,
      createdBy: h.createdBy?.fullName ?? null,
    })),
  }
}

export type Wallet = Awaited<ReturnType<typeof getWallet>>
export type WalletRow = Wallet["history"][number]

/** Giới hạn một lần điều chỉnh tay [Giả định]: bằng trần tổng tháng (BR-016). */
export const MAX_ADJUSTMENT = 1_500

/**
 * API-040 adjustPoints — PER-013 (HR, trừ của mình — BR-001). Giao dịch ADJUSTMENT mới có lý do bắt buộc (BR-017),
 * khoá người nhận (ADR-008); trừ điểm không làm số dư âm [Giả định]. Ghi nhật ký.
 */
export async function adjustPoints(
  tx: Tx,
  actor: Pick<SessionUser, "id">,
  input: { userId: string; amount: number; reason: string; workDate?: string | null },
) {
  if (actor.id === input.userId) throw new AppError("SELF_ACTION_FORBIDDEN", "Không được tự điều chỉnh điểm cho chính mình")
  const reason = input.reason.trim()
  if (!reason) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do điều chỉnh")
  if (reason.length > 500) throw new AppError("VALIDATION_ERROR", "Lý do tối đa 500 ký tự")
  if (!Number.isInteger(input.amount) || input.amount === 0) throw new AppError("VALIDATION_ERROR", "Số điểm phải là số nguyên khác 0")
  if (Math.abs(input.amount) > MAX_ADJUSTMENT) throw new AppError("VALIDATION_ERROR", `Mỗi lần điều chỉnh tối đa ${MAX_ADJUSTMENT} điểm`)
  if (input.workDate && !isYmd(input.workDate)) throw new AppError("VALIDATION_ERROR", "Ngày công không hợp lệ")

  await lockUser(tx, input.userId)
  const target = await tx.user.findUnique({ where: { id: input.userId }, select: { id: true, attendanceExempt: true } })
  if (!target) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng")
  // ADR-016 sửa 18/11/2026 — người miễn chấm công không tính điểm
  if (target.attendanceExempt && input.amount > 0) throw new AppError("ATTENDANCE_EXEMPT", "Người này được miễn chấm công — không cộng điểm")
  const [before, held] = await Promise.all([balanceOf(tx, input.userId), heldPoints(tx, input.userId)])
  // Không trừ vào phần đang giữ cho phiếu đổi quà (M10-02) — quầy xác nhận sau đó không làm số dư âm
  if (before - held + input.amount < 0) {
    throw new AppError("INSUFFICIENT_POINTS", `Khả dụng hiện có ${before - held} điểm — không trừ được ${-input.amount} điểm`)
  }

  const row = await tx.pointTransaction.create({
    data: {
      userId: input.userId, amount: input.amount, source: "ADJUSTMENT", reason, createdById: actor.id,
      workDate: input.workDate ? toDate(input.workDate) : null,
    },
    select: { id: true },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "point.adjust", targetType: "user", targetId: input.userId,
    before: { balance: before }, after: { balance: before + input.amount, amount: input.amount }, reason,
  })
  return { txId: row.id, balance: before + input.amount }
}
