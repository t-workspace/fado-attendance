import "server-only"
import type { db } from "@/lib/db"
import type { Prisma } from "@/lib/generated/prisma/client"
import { PAGE_SIZE, pageCount, pageWindow } from "@/lib/pagination"
import type { Tx } from "@/lib/transaction"
import { computeDaysForUsers, dateRange, firstDayOf, firstDaysOf } from "./days"
import type { DayResult } from "./engine/compute-day"
import { periodBounds, summarizeMonth, type MonthSummary } from "./engine/timesheet"
import { PRIMARY_ASSIGNMENT_SELECT, primaryUnit } from "@/features/identity/employees"

/**
 * API-041 getMyCalendar (FR-035) và API-042 getTimesheet (FR-036) — tính khi đọc (ADR-007) từ `computeDay`.
 * Theo **kỳ công 28 → 27** (BR-036): `month` "2026-12" = 28/11 → 27/12.
 * Ngày trước lần chấm đầu tiên của người đó (BR-015, Q-23 tháng 11 ghép máy cũ) → `null`, không tính vắng.
 */

type Client = Tx | typeof db

export type TimesheetRow = {
  user: { id: string; fullName: string; email: string; employeeCode: string | null; company: string | null; department: string | null; position: string | null }
  /** Một phần tử mỗi ngày của kỳ; null = trước ngày bắt đầu dùng app */
  days: (DayResult | null)[]
  summary: MonthSummary
}

/** `page`: có khi gọi theo trang (SCR-015, 30 người / trang); không có = cả bảng (xuất Excel). */
export type Timesheet = {
  month: string; dates: string[]; rows: TimesheetRow[]
  page?: { page: number; pages: number; total: number; pageSize: number }
}

function invalidMonth(month: string) {
  const b = periodBounds(month)
  if (!b) throw new Error(`Kỳ công không hợp lệ: ${month}`)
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
  const map = first
    ? await computeDaysForUsers(client, {
        users: [{ id: input.userId, startFrom: first }], from, to, today: input.today, timeZone: input.timeZone,
      })
    : new Map<string, DayResult[]>()
  const days = fill(dates, map.get(input.userId))
  return { month: input.month, dates, days, summary: summarizeMonth(days, input.today), startedOn: first }
}

/**
 * API-042 — bảng công kỳ 28 → 27 (PER-011): mọi người không `attendance_exempt` (BOD), lọc theo tên / email / mã NV, công ty, phòng ban.
 * Gọi `requirePermission("timesheet.view")` ở trang / route trước khi gọi hàm này.
 */
export async function timesheet(
  client: Client,
  input: { month: string; q?: string; companyId?: string; departmentId?: string; today: string; timeZone: string; page?: number },
): Promise<Timesheet> {
  const { from, to } = invalidMonth(input.month)
  const dates = dateRange(from, to)
  const q = input.q?.trim()
  const where: Prisma.UserWhereInput = {
    attendanceExempt: false,
    // ADR-020: lọc theo bất kỳ phân công nào ở công ty / phòng ban (kể cả bộ phận con của phòng ban)
    ...(input.companyId || input.departmentId
      ? {
          assignments: {
            some: {
              ...(input.companyId ? { companyId: input.companyId } : {}),
              ...(input.departmentId ? { OR: [{ departmentId: input.departmentId }, { department: { parentId: input.departmentId } }] } : {}),
            },
          },
        }
      : {}),
    ...(q
      ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { employeeCode: { contains: q, mode: "insensitive" } }] }
      : {}),
  }
  // Có `page`: chỉ tính ngày công cho người của trang đó (lib/pagination.ts); không có: cả bảng (Excel)
  const total = input.page ? await client.user.count({ where }) : 0
  const w = input.page ? pageWindow(input.page, total, PAGE_SIZE.timesheet) : null
  const people = await client.user.findMany({
    where,
    orderBy: [{ fullName: "asc" }],
    select: {
      id: true, fullName: true, email: true, employeeCode: true,
      ...PRIMARY_ASSIGNMENT_SELECT,
    },
    ...(w ? { skip: w.skip, take: w.take } : {}),
  })
  const firsts = await firstDaysOf(client, people.map((p) => p.id))
  const users = people.filter((p) => firsts.has(p.id)).map((p) => ({ id: p.id, startFrom: firsts.get(p.id)! }))
  const map = await computeDaysForUsers(client, { users, from, to, today: input.today, timeZone: input.timeZone })
  const rows = people.map((p) => {
    const days = fill(dates, map.get(p.id))
    const user = {
      id: p.id, fullName: p.fullName, email: p.email, employeeCode: p.employeeCode,
      ...primaryUnit(p),
    }
    return { user, days, summary: summarizeMonth(days, input.today) }
  })
  return {
    month: input.month, dates, rows,
    ...(w ? { page: { page: w.page, pages: pageCount(total, PAGE_SIZE.timesheet), total, pageSize: PAGE_SIZE.timesheet } } : {}),
  }
}
