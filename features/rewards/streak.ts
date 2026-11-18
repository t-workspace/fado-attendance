import "server-only"
import { computeDays, firstDayOf } from "@/features/attendance/days"
import { addDays, isoWeekday, isWeekend } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { computeStreak, nextMilestone, streakStarted, unpaidMilestones, type StreakMark, type StreakResult } from "./engine/streak"
import { award } from "./ledger"
import { ruleSetFor, ruleTimeline } from "./rules"

/**
 * FR-016 — chuỗi đúng giờ tính khi đọc từ ngày công (ADR-007) và trả mốc còn thiếu (BR-014).
 * Mốc đã trả của chuỗi hiện tại = giao dịch STREAK có `work_date` trong chuỗi (từ `startDate`) — tính lại không trả trùng (AC-060).
 */

type Client = Tx | typeof db
/** Giới hạn số ngày duyệt ngược khi tính chuỗi (đủ cho > 1 năm) */
const LOOKBACK_DAYS = 400
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

export async function streakFor(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const [rules, timeline, first] = await Promise.all([ruleSetFor(client, input.today), ruleTimeline(client), firstDayOf(client, input.userId)])
  const from = first && first > addDays(input.today, -LOOKBACK_DAYS) ? first : addDays(input.today, -LOOKBACK_DAYS)
  const days = first ? await computeDays(client, { ...input, from, to: input.today }) : []
  // Ngày có chấm vào (để dải T2–T7 phân biệt "đã chấm nhưng đứt chuỗi" với "không chấm")
  const checked = new Set(days.filter((d) => d.inAt).map((d) => d.date))
  return { streak: computeStreak(days, timeline), config: rules.config, checked }
}

/** BR-014 — ghi giao dịch điểm chuỗi còn thiếu của chuỗi hiện tại (mỗi ngày từ ngày thứ 3 + thưởng mốc — quy tắc v2) (gọi sau `lockUser`). Trả các mốc vừa ghi. */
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

/** `checked`: có chấm nhưng đứt chuỗi (đi muộn, thiếu giờ); `missed`: ngày làm việc không chấm (PO 17/11 — bỏ dấu ✕) */
export type StripMark = Exclude<StreakMark, "break"> | "checked" | "missed" | "future" | "none" | "off"
/** `streak`: số ngày chuỗi sau ngày đó (ô 🔥 — đúng giờ hoặc giữ chuỗi) */
export type StripCell = { date: string; mark: StripMark; streak?: number }

/**
 * Dải T2–T7 của 2 tuần gần nhất (STYLE_DESIGN §9.2, PO 17/11): 🔥 đúng giờ (cộng chuỗi), ● giữ chuỗi, ✓ đã chấm nhưng đứt chuỗi,
 * vòng trống = không chấm, nét đứt = chưa tới. Không dùng dấu ✕ (dễ hiểu nhầm là nghỉ / vi phạm).
 * Thứ 7 trước 14/11/2026 là ngày nghỉ (BR-009 sửa 14/11, M12-01) → ô "off".
 */
export function weekStrip(streak: Pick<StreakResult, "marks"> & Partial<Pick<StreakResult, "runs">>, today: string, checked: ReadonlySet<string> = new Set()): StripCell[][] {
  const monday = addDays(today, -(isoWeekday(today) - 1))
  return [addDays(monday, -7), monday].map((start) =>
    [0, 1, 2, 3, 4, 5].map((i) => {
      const date = addDays(start, i)
      if (isWeekend(date)) return { date, mark: "off" as const }
      if (date > today) return { date, mark: "future" as const }
      const mark = streak.marks.get(date) ?? "none"
      if (mark === "break") return { date, mark: checked.has(date) ? ("checked" as const) : ("missed" as const) }
      const run = streak.runs?.get(date)
      return run !== undefined && (mark === "on" || mark === "hold" || mark === "freeze") ? { date, mark, streak: run } : { date, mark }
    }),
  )
}

/** Dữ liệu hiển thị chuỗi (SCR-002, SCR-006 — API-017, API-036). */
export async function streakView(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const { streak, config, checked } = await streakFor(client, input)
  return {
    current: streak.current,
    /** Chuỗi đã bắt đầu (🔥 sau tên, ngày được cộng điểm) — PO 17/11: từ ngày đúng giờ liên tiếp thứ `startDays` */
    started: streakStarted(streak.current, config),
    startDays: config.streakStartDays,
    /** Điểm mỗi ngày khi chuỗi đã bắt đầu (0 = quy tắc v1, chỉ thưởng mốc) */
    dailyPoints: config.streakDailyPoints,
    /** Thưởng mốc kế tiếp (5 / 10 / 15 / 20 …) */
    next: nextMilestone(streak.current, config),
    strip: weekStrip(streak, input.today, checked),
    brokeToday: streak.brokeToday,
    /** BR-013 sửa 18/11 — ❄️ đóng băng: đã dùng trong tháng này chưa, và hôm nay có được giữ nhờ đóng băng không */
    freezeUsed: [...streak.frozen].some((d) => d.slice(0, 7) === input.today.slice(0, 7)),
    frozeToday: streak.frozen.has(input.today),
  }
}

export type StreakView = Awaited<ReturnType<typeof streakView>>
