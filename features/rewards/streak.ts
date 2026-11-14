import "server-only"
import { computeDays, firstDayOf } from "@/features/attendance/days"
import { addDays, isoWeekday, isWeekend } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { computeStreak, milestonePoints, nextMilestone, unpaidMilestones, type StreakMark, type StreakResult } from "./engine/streak"
import { award } from "./ledger"
import { ruleSetFor } from "./rules"

/**
 * FR-016 — chuỗi đúng giờ tính khi đọc từ ngày công (ADR-007) và trả mốc còn thiếu (BR-014).
 * Mốc đã trả của chuỗi hiện tại = giao dịch STREAK có `work_date` trong chuỗi (từ `startDate`) — tính lại không trả trùng (AC-060).
 */

type Client = Tx | typeof db
/** Giới hạn số ngày duyệt ngược khi tính chuỗi (đủ cho > 1 năm) */
const LOOKBACK_DAYS = 400
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

export async function streakFor(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const rules = await ruleSetFor(client, input.today)
  const first = await firstDayOf(client, input.userId)
  const from = first && first > addDays(input.today, -LOOKBACK_DAYS) ? first : addDays(input.today, -LOOKBACK_DAYS)
  const days = first ? await computeDays(client, { ...input, from, to: input.today }) : []
  return { streak: computeStreak(days, rules.config), config: rules.config }
}

/** BR-014 — ghi giao dịch mốc còn thiếu của chuỗi hiện tại (gọi sau `lockUser`). Trả các mốc vừa ghi. */
export async function payMilestones(tx: Tx, input: { userId: string; today: string; timeZone: string }) {
  const { streak } = await streakFor(tx, input)
  if (!streak.reached.length || !streak.startDate) return []
  const paid = await tx.pointTransaction.findMany({
    where: { userId: input.userId, source: "STREAK", workDate: { gte: toDate(streak.startDate) } },
    select: { streakLevel: true },
  })
  const out: { level: number; date: string; amount: number; capped: boolean }[] = []
  for (const m of unpaidMilestones(streak, paid.map((p) => p.streakLevel!))) {
    const rules = await ruleSetFor(tx, m.date)
    const r = await award(tx, {
      userId: input.userId, source: "STREAK", amount: m.points, workDate: m.date, streakLevel: m.level, totalCap: rules.config.totalMonthlyCap,
    })
    out.push({ level: m.level, date: m.date, amount: r.amount, capped: r.capped })
  }
  return out
}

export type StripCell = { date: string; mark: StreakMark | "future" | "none" | "off" }

/**
 * Dải T2–T7 của 2 tuần gần nhất (STYLE_DESIGN §6: ✓ đúng giờ, ● giữ chuỗi, ✕ đứt, trống tương lai).
 * Thứ 7 trước 14/11/2026 là ngày nghỉ (BR-009 sửa 14/11, M12-01) → ô "off".
 */
export function weekStrip(streak: Pick<StreakResult, "marks">, today: string): StripCell[][] {
  const monday = addDays(today, -(isoWeekday(today) - 1))
  return [addDays(monday, -7), monday].map((start) =>
    [0, 1, 2, 3, 4, 5].map((i) => {
      const date = addDays(start, i)
      if (isWeekend(date)) return { date, mark: "off" as const }
      return { date, mark: date > today ? "future" : (streak.marks.get(date) ?? "none") }
    }),
  )
}

/** Dữ liệu hiển thị chuỗi (SCR-002, SCR-006 — API-017, API-036). */
export async function streakView(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const { streak, config } = await streakFor(client, input)
  const lastPaid = await client.pointTransaction.findFirst({
    where: { userId: input.userId, source: "STREAK" },
    orderBy: { createdAt: "desc" },
    select: { streakLevel: true, workDate: true, amount: true },
  })
  // Mức mốc gần nhất ≤ chuỗi hiện tại (cho thanh tiến tới mốc kế tiếp)
  let prevLevel = 0
  for (let l = streak.current; l > 0 && l > streak.current - config.streakCycle; l--) {
    if (milestonePoints(l, config) !== null) {
      prevLevel = l
      break
    }
  }
  return {
    current: streak.current,
    prevLevel,
    next: nextMilestone(streak.current, config),
    strip: weekStrip(streak, input.today),
    brokeToday: streak.brokeToday,
    lastMilestone: lastPaid ? { level: lastPaid.streakLevel!, date: toYmd(lastPaid.workDate!), amount: lastPaid.amount } : null,
  }
}

export type StreakView = Awaited<ReturnType<typeof streakView>>
