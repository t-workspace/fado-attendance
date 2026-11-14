import "server-only"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { computeDaysForUsers, dateRange, firstDayOf, firstDaysOf } from "./days"
import type { DayResult } from "./engine/compute-day"
import { monthBounds, summarizeMonth, type MonthSummary } from "./engine/timesheet"

/**
 * API-041 getMyCalendar (FR-035) và API-042 getTimesheet (FR-036) — tính khi đọc (ADR-007) từ `computeDay`.
 * Ngày trước lần chấm đầu tiên của người đó (BR-015, Q-23 tháng 11 ghép máy cũ) → `null`, không tính vắng.
 */

type Client = Tx | typeof db

export type TimesheetRow = {
  user: { id: string; fullName: string; email: string; employeeCode: string | null }
  /** Một phần tử mỗi ngày của tháng; null = trước ngày bắt đầu dùng app */
  days: (DayResult | null)[]
  summary: MonthSummary
}

export type Timesheet = { month: string; dates: string[]; rows: TimesheetRow[] }

function invalidMonth(month: string) {
  const b = monthBounds(month)
  if (!b) throw new Error(`Tháng không hợp lệ: ${month}`)
  return b
}

/** Đổi danh sách ngày (bắt đầu từ startFrom) thành mảng đủ tháng với null ở các ngày chưa dùng app. */
function fill(dates: string[], days: DayResult[] | undefined): (DayResult | null)[] {
  const byDate = new Map((days ?? []).map((d) => [d.date, d]))
  return dates.map((d) => byDate.get(d) ?? null)
}

/** API-041 — lịch công tháng của một người (Owner — PER-010). */
export async function myCalendar(client: Client, input: { userId: string; month: string; today: string; timeZone: string }) {
  const { from, to } = invalidMonth(input.month)
  const dates = dateRange(from, to)
  const first = await firstDayOf(client, input.userId)
  const user = await client.user.findUniqueOrThrow({ where: { id: input.userId }, select: { noSuitableDevice: true } })
  const map = first
    ? await computeDaysForUsers(client, {
        users: [{ id: input.userId, startFrom: first, noSuitableDevice: user.noSuitableDevice }], from, to, today: input.today, timeZone: input.timeZone,
      })
    : new Map<string, DayResult[]>()
  const days = fill(dates, map.get(input.userId))
  return { month: input.month, dates, days, summary: summarizeMonth(days, input.today), startedOn: first }
}

/**
 * API-042 — bảng công tháng cho HR (PER-011): mọi người không `attendance_exempt`, lọc theo tên / email / mã NV.
 * Gọi `requireRole("HR")` ở trang / route trước khi gọi hàm này.
 */
export async function timesheet(client: Client, input: { month: string; q?: string; today: string; timeZone: string }): Promise<Timesheet> {
  const { from, to } = invalidMonth(input.month)
  const dates = dateRange(from, to)
  const q = input.q?.trim()
  const people = await client.user.findMany({
    where: {
      attendanceExempt: false,
      ...(q
        ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { employeeCode: { contains: q, mode: "insensitive" } }] }
        : {}),
    },
    orderBy: [{ fullName: "asc" }],
    select: { id: true, fullName: true, email: true, employeeCode: true, noSuitableDevice: true },
    take: 500,
  })
  const firsts = await firstDaysOf(client, people.map((p) => p.id))
  const users = people.filter((p) => firsts.has(p.id)).map((p) => ({ id: p.id, startFrom: firsts.get(p.id)!, noSuitableDevice: p.noSuitableDevice }))
  const map = await computeDaysForUsers(client, { users, from, to, today: input.today, timeZone: input.timeZone })
  const rows = people.map((p) => {
    const days = fill(dates, map.get(p.id))
    return { user: { id: p.id, fullName: p.fullName, email: p.email, employeeCode: p.employeeCode }, days, summary: summarizeMonth(days, input.today) }
  })
  return { month: input.month, dates, rows }
}
