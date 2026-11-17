import "server-only"
import { computeDays, computeDaysForUsers, firstDayOf, firstDaysOf } from "@/features/attendance/days"
import { addDays, monthEnd, monthStart } from "@/features/attendance/engine/workday"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"
import { lockUser, withTransaction, type Tx } from "@/lib/transaction"
import { decideTier, FIRST_MONTH, previewTier, tierStats, type TierDecision, type TierStats, type TierValue } from "./engine/tier"
import { award } from "./ledger"
import { ruleSetFor } from "./rules"

/**
 * FR-017 hạng tạm tính (tính khi đọc — ADR-007) và FR-018 chốt tháng (UC-006): chốt một lần ở yêu cầu đầu tiên sau khi
 * hết tháng — không cần lịch chạy. Snapshot `monthly_tiers` + giao dịch TIER (A-51: đơn duyệt sau khi chốt không chốt lại).
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)
const nextMonth = (month: string) => monthStart(addDays(monthEnd(month), 1))
export const previousMonth = (today: string) => monthStart(addDays(monthStart(today), -1))

/** API-017 / API-036 — hạng tạm tính tháng này + hạng đã chốt tháng trước (SCR-006). */
export async function tierView(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const month = monthStart(input.today)
  const end = monthEnd(input.today)
  const prev = previousMonth(input.today)
  const [rules, first, closed, closedPoints] = await Promise.all([
    // Quy tắc áp dụng khi chốt = phiên bản hiệu lực ngày cuối tháng (closeMonthIn) — tạm tính dùng đúng bản đó, kể cả bản đã hẹn
    ruleSetFor(client, end),
    firstDayOf(client, input.userId),
    client.monthlyTier.findUnique({ where: { userId_month: { userId: input.userId, month: toDate(prev) } } }),
    client.pointTransaction.findFirst({ where: { userId: input.userId, source: "TIER", periodMonth: toDate(prev) }, select: { amount: true } }),
  ])
  // Chưa chấm lần nào (vừa đăng ký thiết bị…): tính từ hôm nay — mục tiêu cho các ngày còn lại của tháng
  const start = first ?? input.today
  const from = start > month ? start : month
  const days = start <= end ? await computeDays(client, { ...input, from, to: end }) : []
  return {
    month,
    preview: previewTier(tierStats(days), month, rules.config),
    tiers: rules.config.tiers,
    /** Quy tắc v1: có ngày vắng là không xét hạng; v2: chỉ xét % đúng giờ */
    noAbsence: rules.config.tierNoAbsence,
    lastMonth: closed
      ? { month: prev, tier: closed.tier as TierValue, onTimeDays: closed.onTimeDays, requiredDays: closed.requiredDays, points: closedPoints?.amount ?? 0 }
      : null,
  }
}

export type TierView = Awaited<ReturnType<typeof tierView>>

export type ClosedUser = { userId: string; stats: TierStats; decision: TierDecision; awarded: number; capped: boolean }

/**
 * Chốt `month` (ngày 1) trong transaction đã mở. Khoá advisory theo tháng (thử khoá — yêu cầu khác đang chốt thì bỏ qua,
 * không chờ) + PK `month_closings` (`ON CONFLICT DO NOTHING`, 0 dòng → đã chốt) ⇒ chốt đúng một lần (UC-006 E1).
 */
export async function closeMonthIn(tx: Tx, input: { month: string; today: string; timeZone: string }) {
  const { month, today, timeZone } = input
  const end = monthEnd(month)
  if (end >= today) throw new Error(`Tháng ${month.slice(0, 7)} chưa kết thúc`)
  const [lock] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${`close:${month.slice(0, 7)}`})) AS locked`
  if (!lock?.locked) return { status: "BUSY" as const, users: [] as ClosedUser[] }
  const inserted = await tx.$executeRaw`INSERT INTO month_closings (month) VALUES (${month}::date) ON CONFLICT DO NOTHING`
  if (!inserted) return { status: "ALREADY" as const, users: [] as ClosedUser[] }

  const rules = await ruleSetFor(tx, end)
  const people = await tx.user.findMany({ where: { attendanceExempt: false }, select: { id: true }, orderBy: { id: "asc" } })
  const firsts = await firstDaysOf(tx, people.map((p) => p.id))
  const inMonth = people.filter((p) => (firsts.get(p.id) ?? "9999-12-31") <= end)
  const days = await computeDaysForUsers(tx, {
    users: inMonth.map((p) => ({ id: p.id, startFrom: firsts.get(p.id)! })),
    from: month, to: end, today, timeZone,
  })

  const users: ClosedUser[] = inMonth.map((p) => {
    const stats = tierStats(days.get(p.id) ?? [])
    return { userId: p.id, stats, decision: decideTier(stats, month, rules.config), awarded: 0, capped: false }
  })
  await tx.monthlyTier.createMany({
    data: users.map((u) => ({
      userId: u.userId, month: toDate(month), tier: u.decision.tier, onTimeDays: u.stats.onTimeDays, requiredDays: u.stats.requiredDays,
    })),
  })
  // Điểm hạng: một giao dịch TIER / người / tháng (unique một phần), trần tổng tháng của tháng đó (BR-016)
  for (const u of users) {
    if (u.decision.points <= 0) continue
    await lockUser(tx, u.userId)
    const r = await award(tx, { userId: u.userId, source: "TIER", amount: u.decision.points, periodMonth: month, totalCap: rules.config.totalMonthlyCap })
    u.awarded = r.amount
    u.capped = r.capped
  }
  return { status: "CLOSED" as const, users }
}

/** Tháng gần nhất đã biết là chốt xong (bộ nhớ của tiến trình) — các yêu cầu sau trong tháng không cần đọc database. */
let closedThrough: string | null = null

/**
 * FR-018 — gọi ở đầu mọi yêu cầu đã đăng nhập (`getCurrentUser`). Chốt mọi tháng đã kết thúc từ tháng đầu dùng app mà
 * chưa chốt. Rẻ: một lần đọc `month_closings` mỗi tháng mỗi tiến trình.
 */
export async function ensureMonthClosed(now = new Date()) {
  const today = localDate(now, env.APP_TIMEZONE)
  const target = previousMonth(today)
  if (target < FIRST_MONTH || (closedThrough && closedThrough >= target)) return
  const rows = await db.monthClosing.findMany({ where: { month: { gte: toDate(FIRST_MONTH), lte: toDate(target) } }, select: { month: true } })
  const closed = new Set(rows.map((r) => toYmd(r.month)))
  let done = true
  for (let m = FIRST_MONTH; m <= target; m = nextMonth(m)) {
    if (closed.has(m)) continue
    const r = await withTransaction((tx) => closeMonthIn(tx, { month: m, today, timeZone: env.APP_TIMEZONE }), { timeout: 120_000 })
    if (r.status === "BUSY") done = false
  }
  if (done) closedThrough = target
}
