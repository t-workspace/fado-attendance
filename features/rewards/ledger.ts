import "server-only"
import { monthStart } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { capAmount, TOTAL_CAP_REASON } from "./engine/points"

/**
 * FR-019, BR-016, BR-017 — sổ cái điểm `point_transactions` (chỉ thêm — ADR-008, ADR-014).
 * Mọi hàm ghi phải chạy sau `lockUser()` của người nhận (mutex theo người) nên kiểm trần trên dữ liệu đã khoá.
 */

type Client = Tx | typeof db
export type AutoSource = "BOX" | "OVERTIME" | "STREAK" | "TIER"

const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/**
 * Điểm tự động (hộp, dư công, mốc, hạng) đã nhận trong tháng của `ymd` — tính trần tổng 1.500 (BR-016).
 * Tháng của giao dịch = tháng của ngày công (`work_date`) hoặc tháng hạng (`period_month`).
 * [Giả định] Điều chỉnh tay của HR (ADJUSTMENT) không tính và không bị cắt trần: đó là sửa sai có lý do, có nhật ký.
 */
export async function monthEarned(client: Client, userId: string, ymd: string, source?: AutoSource): Promise<number> {
  const from = monthStart(ymd)
  const [row] = await client.$queryRaw<{ total: bigint | null }[]>`
    SELECT sum(amount) AS total FROM point_transactions
    WHERE user_id = ${userId}::uuid AND amount > 0
      AND source IN ('BOX', 'OVERTIME', 'STREAK', 'TIER') AND (${source ?? null}::text IS NULL OR source::text = ${source ?? null}::text)
      AND coalesce(work_date, period_month) >= ${from}::date
      AND coalesce(work_date, period_month) < (${from}::date + interval '1 month')`
  return Number(row?.total ?? 0)
}

export type AwardInput = {
  userId: string
  source: AutoSource
  amount: number
  workDate?: string
  streakLevel?: number
  periodMonth?: string
  rewardBoxId?: string
  /** Trần tổng tháng của quy tắc hiệu lực (≤ HARD_LIMITS.totalMonthly) */
  totalCap: number
}

/** `applyCaps` — ghi điểm dương, cắt phần vượt trần tổng tháng; cắt hết thì không ghi (AC-072: "Chạm trần tổng tháng"). */
export async function award(tx: Tx, input: AwardInput): Promise<{ amount: number; capped: boolean; txId: string | null }> {
  if (input.amount <= 0) return { amount: 0, capped: false, txId: null }
  // ADR-016 sửa 18/11/2026 — người miễn chấm công không tính điểm (chốt hạng tháng, mốc chuỗi… đều bỏ qua)
  const owner = await tx.user.findUnique({ where: { id: input.userId }, select: { attendanceExempt: true } })
  if (owner?.attendanceExempt) return { amount: 0, capped: false, txId: null }
  const earned = await monthEarned(tx, input.userId, input.workDate ?? input.periodMonth!)
  const { amount, capped } = capAmount(input.amount, earned, input.totalCap)
  if (amount <= 0) return { amount: 0, capped, txId: null }
  const row = await tx.pointTransaction.create({
    data: {
      userId: input.userId, amount, source: input.source,
      workDate: input.workDate ? toDate(input.workDate) : null,
      streakLevel: input.streakLevel ?? null,
      periodMonth: input.periodMonth ? toDate(input.periodMonth) : null,
      rewardBoxId: input.rewardBoxId ?? null,
      reason: capped ? TOTAL_CAP_REASON : null,
    },
    select: { id: true },
  })
  return { amount, capped, txId: row.id }
}

/** Số dư = tổng giao dịch (tính khi đọc — ADR-007). */
export async function balanceOf(client: Client, userId: string): Promise<number> {
  const r = await client.pointTransaction.aggregate({ where: { userId }, _sum: { amount: true } })
  return r._sum.amount ?? 0
}

/** Tổng một nguồn cho một ngày công (VD dư công đã ghi cho hôm nay — giao dịch chênh lệch BR-012). */
export async function dayTotal(client: Client, userId: string, source: AutoSource, ymd: string): Promise<number> {
  const r = await client.pointTransaction.aggregate({ where: { userId, source, workDate: toDate(ymd) }, _sum: { amount: true } })
  return r._sum.amount ?? 0
}
