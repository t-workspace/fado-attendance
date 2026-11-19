import "server-only"
import { monthEnd } from "@/features/attendance/engine/workday"
import { ruleSetFor } from "@/features/rewards/rules"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { FieldError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"
import { budgetStatus, type BudgetLevel } from "./engine"

/**
 * FR-041 — báo cáo chi phí quà (API-052, PER-019) + ngân sách tháng (API-053, PER-015). BR-030: chi phí = điểm đã đổi
 * × hệ số đ/điểm; ≥ 80% cảnh báo; ≥ 100% làm theo lựa chọn của Admin (chỉ cảnh báo / tạm dừng hộp điểm tới tháng sau).
 * Chấm công không bao giờ bị dừng. "Điểm đã đổi trong tháng" tính theo ngày quầy xác nhận (giờ VN).
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

export type CostReport = {
  month: string
  vndPerPoint: number
  issued: { source: string; points: number }[]
  issuedTotal: number
  redeemedPoints: number
  redemptions: number
  costVnd: number
  budget: { budgetVnd: number; onExceed: "WARN" | "PAUSE_BOX" } | null
  pct: number | null
  level: BudgetLevel
  topItems: { itemName: string; count: number; points: number }[]
}

/** Điểm đã đổi (giao dịch REDEMPTION, theo ngày VN tạo giao dịch) trong tháng `month` ("YYYY-MM-01"). */
async function redeemedIn(client: Client, month: string) {
  const [row] = await client.$queryRaw<{ points: bigint | null; n: bigint }[]>`
    SELECT -sum(amount) AS points, count(*) AS n FROM point_transactions
    WHERE source = 'REDEMPTION'
      AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${month}::date
      AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < (${month}::date + interval '1 month')`
  return { points: Number(row?.points ?? 0), n: Number(row?.n ?? 0) }
}

const rateFor = async (client: Client, month: string, today: string) => {
  const end = monthEnd(month)
  return (await ruleSetFor(client, end < today ? end : today < month ? month : today)).config.pointValueVnd
}

/** API-052 getCostReport. */
export async function costReport(client: Client, month: string, today: string): Promise<CostReport> {
  const [rate, red, issuedRows, top, budget] = await Promise.all([
    rateFor(client, month, today),
    redeemedIn(client, month),
    client.$queryRaw<{ source: string; points: bigint }[]>`
      SELECT source::text AS source, sum(amount) AS points FROM point_transactions
      WHERE amount > 0 AND source <> 'REDEMPTION'
        AND coalesce(work_date, period_month, (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) >= ${month}::date
        AND coalesce(work_date, period_month, (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) < (${month}::date + interval '1 month')
      GROUP BY source ORDER BY 2 DESC`,
    client.$queryRaw<{ item_name: string; n: bigint; points: bigint }[]>`
      SELECT item_name, sum(n) AS n, sum(points) AS points FROM (
        SELECT r.item_name, 1 AS n, r.points_snapshot AS points FROM redemptions r
        WHERE r.status = 'DELIVERED'
          AND (r.confirmed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${month}::date
          AND (r.confirmed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < (${month}::date + interval '1 month')
        UNION ALL
        SELECT l.item_name, l.quantity AS n, l.unit_points * l.quantity AS points FROM redemption_ticket_lines l
        JOIN redemption_tickets t ON t.id = l.ticket_id
        WHERE t.status = 'CONFIRMED'
          AND (t.handled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${month}::date
          AND (t.handled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < (${month}::date + interval '1 month')
      ) x GROUP BY item_name ORDER BY 2 DESC, 3 DESC LIMIT 10`,
    client.monthlyBudget.findUnique({ where: { month: toDate(month) } }),
  ])
  const issued = issuedRows.map((r) => ({ source: r.source, points: Number(r.points) }))
  const costVnd = red.points * rate
  const b = budget ? { budgetVnd: Number(budget.budgetVnd), onExceed: budget.onExceed } : null
  const { pct, level } = budgetStatus(costVnd, b?.budgetVnd ?? null)
  return {
    month, vndPerPoint: rate, issued, issuedTotal: issued.reduce((s, r) => s + r.points, 0), redeemedPoints: red.points,
    redemptions: red.n, costVnd, budget: b, pct, level, topItems: top.map((t) => ({ itemName: t.item_name, count: Number(t.n), points: Number(t.points) })),
  }
}

/** BR-030 — hộp điểm tạm dừng ngày `date` khi tháng đó đã vượt ngân sách và Admin chọn PAUSE_BOX (FR-014 đọc). */
export async function boxPaused(client: Client, date: string): Promise<boolean> {
  const month = `${date.slice(0, 7)}-01`
  const budget = await client.monthlyBudget.findUnique({ where: { month: toDate(month) } })
  if (!budget || budget.onExceed !== "PAUSE_BOX") return false
  const [red, rate] = await Promise.all([redeemedIn(client, month), rateFor(client, month, date)])
  return red.points * rate >= Number(budget.budgetVnd)
}

/** API-053 upsertMonthlyBudget — Admin (PER-015). Ghi nhật ký cũ → mới. */
export async function upsertMonthlyBudget(tx: Tx, actor: { id: string }, input: { month: string; budgetVnd: number; onExceed: "WARN" | "PAUSE_BOX" }) {
  if (!/^\d{4}-\d{2}-01$/.test(input.month)) throw new FieldError("month", "Vui lòng chọn tháng")
  if (!Number.isSafeInteger(input.budgetVnd) || input.budgetVnd <= 0) throw new FieldError("budgetVnd", "Ngân sách phải là số tiền dương")
  if (input.budgetVnd > 10_000_000_000) throw new FieldError("budgetVnd", "Ngân sách quá lớn")
  const before = await tx.monthlyBudget.findUnique({ where: { month: toDate(input.month) } })
  const row = await tx.monthlyBudget.upsert({
    where: { month: toDate(input.month) },
    create: { month: toDate(input.month), budgetVnd: BigInt(input.budgetVnd), onExceed: input.onExceed, updatedById: actor.id },
    update: { budgetVnd: BigInt(input.budgetVnd), onExceed: input.onExceed, updatedById: actor.id },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "monthly_budget.save", targetType: "monthly_budget",
    before: before ? { month: input.month, budgetVnd: Number(before.budgetVnd), onExceed: before.onExceed } : undefined,
    after: { month: input.month, budgetVnd: input.budgetVnd, onExceed: input.onExceed },
  })
  return { month: input.month, budgetVnd: Number(row.budgetVnd), onExceed: row.onExceed }
}
