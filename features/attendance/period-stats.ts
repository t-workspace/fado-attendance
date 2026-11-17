import "server-only"
import { addDays, isWorkday } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { calendarMap } from "./calendar"
import { computeDays, firstDayOf } from "./days"
import { periodStats, type PeriodStats } from "./engine/period-stats"
import { periodBounds, periodOf } from "./engine/timesheet"

/**
 * SCR-002 — thống kê gọn của chính mình (PO 17/11): giờ làm, công, thiếu công trong **kỳ công đang mở** (28 → 27, BR-036 —
 * khớp bảng công / lịch công), và số ngày phép đã dùng trong năm (đơn nghỉ đã duyệt). Số dư phép năm cần HR chốt số ngày phép
 * (Q-06, FR-049 sau hạn) — chưa có thì không hiện "còn lại".
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

export type MyPeriodStats = PeriodStats & { period: string; from: string; to: string; leaveDaysYear: number }

export async function myPeriodStats(client: Client, input: { userId: string; today: string; timeZone: string }): Promise<MyPeriodStats> {
  const period = periodOf(input.today)
  const { from: periodFrom, to } = periodBounds(period)!
  const first = await firstDayOf(client, input.userId)
  const from = first && first > periodFrom ? first : periodFrom
  const [days, leaveDaysYear] = await Promise.all([
    first && from <= input.today ? computeDays(client, { ...input, from, to: input.today }) : Promise.resolve([]),
    leaveDaysInYear(client, input.userId, input.today.slice(0, 4)),
  ])
  return { period, from: periodFrom, to, leaveDaysYear, ...periodStats(days, input.today) }
}

/** Ngày nghỉ phép đã duyệt trong năm (ngày làm việc; nửa ngày = 0,5). */
async function leaveDaysInYear(client: Client, userId: string, year: string) {
  const start = `${year}-01-01`
  const end = `${year}-12-31`
  const rows = await client.leaveRequest.findMany({
    where: { userId, status: "APPROVED", fromDate: { lte: toDate(end) }, toDate: { gte: toDate(start) } },
    select: { fromDate: true, toDate: true, part: true },
  })
  if (!rows.length) return 0
  const calendar = await calendarMap(client, start, end)
  let total = 0
  for (const r of rows) {
    const a = toYmd(r.fromDate) < start ? start : toYmd(r.fromDate)
    const b = toYmd(r.toDate) > end ? end : toYmd(r.toDate)
    for (let d = a; d <= b; d = addDays(d, 1)) if (isWorkday(d, calendar.get(d) ?? null)) total += r.part === "FULL" ? 1 : 0.5
  }
  return total
}
