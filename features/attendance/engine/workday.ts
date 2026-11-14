/**
 * BR-009 — ngày làm việc (hàm thuần): Thứ 2 – Thứ 7 từ 14/11/2026 (trước đó Thứ 2 – Thứ 6), trừ ngày lễ / nghỉ bù trong lịch;
 * cộng ngày làm bù. PO đổi 14/11/2026 (M3-03: từ 16/11; M12-01: Thứ 7 14/11 cũng là ngày làm việc) — BACKLOG Spec Changes.
 * Ngày là chuỗi "YYYY-MM-DD" theo giờ Việt Nam (BR-031) — không dùng `new Date()` để suy ra ngày.
 */

export type CalendarKind = "HOLIDAY" | "COMPENSATORY_OFF" | "MAKEUP_WORKDAY"
export type CalendarEntry = { kind: CalendarKind; name: string }

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/

/** "YYYY-MM-DD" hợp lệ (có thật trên lịch)? */
export function isYmd(s: string): boolean {
  const m = YMD.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.toISOString().slice(0, 10) === s
}

/** Thứ trong tuần theo ISO: 1 = Thứ 2 … 7 = Chủ nhật. */
export function isoWeekday(ymd: string): number {
  const m = YMD.exec(ymd)
  if (!m) throw new Error(`Ngày không hợp lệ: ${ymd}`)
  const dow = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()
  return dow === 0 ? 7 : dow
}

/** Cộng / trừ `n` ngày lịch cho "YYYY-MM-DD" (không phụ thuộc múi giờ máy). */
export function addDays(ymd: string, n: number): string {
  const m = YMD.exec(ymd)
  if (!m) throw new Error(`Ngày không hợp lệ: ${ymd}`)
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n)).toISOString().slice(0, 10)
}

/** Ngày 1 của tháng chứa `ymd` ("2026-11-01"). */
export const monthStart = (ymd: string) => `${ymd.slice(0, 7)}-01`

/** Ngày cuối của tháng chứa `ymd`. */
export const monthEnd = (ymd: string) => addDays(monthStart(addDays(monthStart(ymd), 31)), -1)

/** Ngày bắt đầu làm Thứ 7 (BR-009 sửa 14/11/2026 — M12-01). Trước ngày này Thứ 7 là ngày nghỉ — chuỗi / hạng cũ không tính lại. */
export const SATURDAY_WORK_FROM = "2026-11-14"

/** Ngày nghỉ hằng tuần: Chủ nhật; Thứ 7 trước `SATURDAY_WORK_FROM`. */
export function isWeekend(ymd: string): boolean {
  const dow = isoWeekday(ymd)
  return dow === 7 || (dow === 6 && ymd < SATURDAY_WORK_FROM)
}

/** Số ngày làm việc thường trong tuần chứa `ymd` (5 trước tuần 14/11/2026, 6 từ đó) — cho dải 🔥. */
export const workdaysPerWeek = (ymd: string) => (addDays(ymd, 6 - isoWeekday(ymd)) < SATURDAY_WORK_FROM ? 5 : 6)

/** Có tính công ngày này không (BR-009). */
export function isWorkday(ymd: string, calendar?: CalendarEntry | null): boolean {
  if (calendar?.kind === "MAKEUP_WORKDAY") return true
  if (calendar?.kind === "HOLIDAY" || calendar?.kind === "COMPENSATORY_OFF") return false
  return !isWeekend(ymd)
}

/** Kiểm loại ngày khớp thứ (cùng quy tắc với CHECK của migration `calendar_days`). `null` = hợp lệ. */
export function calendarKindError(ymd: string, kind: CalendarKind): string | null {
  const six = ymd >= SATURDAY_WORK_FROM
  if (kind === "MAKEUP_WORKDAY" && !isWeekend(ymd)) return six ? "Ngày làm bù phải là Chủ nhật" : "Ngày làm bù phải là Thứ 7 hoặc Chủ nhật"
  if (kind === "COMPENSATORY_OFF" && isWeekend(ymd)) return six ? "Ngày nghỉ bù phải là ngày từ Thứ 2 đến Thứ 7" : "Ngày nghỉ bù phải là ngày từ Thứ 2 đến Thứ 6"
  return null
}

const WEEKDAY_VI = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"]

/** "Thứ 4, 24/11/2026" (STYLE_DESIGN §7). */
export function formatYmd(ymd: string, withWeekday = true): string {
  const [y, m, d] = ymd.split("-")
  const date = `${d}/${m}/${y}`
  return withWeekday ? `${WEEKDAY_VI[isoWeekday(ymd)]}, ${date}` : date
}
