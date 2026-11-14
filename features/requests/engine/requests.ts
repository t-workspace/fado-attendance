/**
 * MOD-03 — quy tắc thuần của đơn nghỉ phép (BR-025) và đơn làm việc tại nhà (BR-033, PO 14/11/2026).
 * Ngày là "YYYY-MM-DD" giờ VN (BR-031). Không gọi database — test được độc lập.
 */
import { addDays, isYmd } from "@/features/attendance/engine/workday"

export type DayPart = "FULL" | "AM" | "PM"
export type RequestKind = "LEAVE" | "WFH"

/** Một đơn tối đa 31 ngày (CHECK trong migration). */
export const MAX_RANGE_DAYS = 31
/** Đơn nghỉ được tạo lùi tối đa 30 ngày (nghỉ ốm đột xuất báo sau) [Giả định]. */
export const LEAVE_BACKDATE_DAYS = 30
/** Đơn tạo trước tối đa 90 ngày [Giả định]. */
export const AHEAD_DAYS = 90
/** Buổi sáng = trước 12:00, buổi chiều = từ 12:00 (giờ VN). */
export const NOON_MINUTE = 12 * 60

export const rangesOverlap = (aFrom: string, aTo: string, bFrom: string, bTo: string) => aFrom <= bTo && bFrom <= aTo

/** Hai phần ngày có trùng không — sáng + chiều thì không trùng. */
export const partsOverlap = (a: DayPart, b: DayPart) => a === "FULL" || b === "FULL" || a === b

/** Hai đơn có trùng buổi không (BR-025, BR-033). */
export function requestsOverlap(a: { from: string; to: string; part: DayPart }, b: { from: string; to: string; part: DayPart }) {
  return rangesOverlap(a.from, a.to, b.from, b.to) && partsOverlap(a.part, b.part)
}

/** Buổi của một thời điểm theo phút trong ngày (giờ VN). */
export const sessionOf = (minuteOfDay: number): "AM" | "PM" => (minuteOfDay < NOON_MINUTE ? "AM" : "PM")

/** Đơn phần `part` có phủ buổi `session` không. */
export const coversSession = (part: DayPart, session: "AM" | "PM") => part === "FULL" || part === session

export type RangeInput = { kind: RequestKind; from: string; to: string; part: DayPart; today: string }

/** Kiểm khoảng ngày của đơn. Trả câu lỗi tiếng Việt, `null` = hợp lệ. */
export function rangeError({ kind, from, to, part, today }: RangeInput): string | null {
  if (!isYmd(from) || !isYmd(to)) return "Ngày không hợp lệ"
  if (from > to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc"
  if (part !== "FULL" && from !== to) return "Đơn nửa ngày chỉ chọn một ngày"
  if (addDays(from, MAX_RANGE_DAYS) < to) return `Một đơn tối đa ${MAX_RANGE_DAYS + 1} ngày`
  if (to > addDays(today, AHEAD_DAYS)) return `Chỉ tạo đơn trước tối đa ${AHEAD_DAYS} ngày`
  if (kind === "WFH" && from < today) return "Đơn làm việc tại nhà phải bắt đầu từ hôm nay trở đi"
  if (kind === "LEAVE" && from < addDays(today, -LEAVE_BACKDATE_DAYS)) return `Đơn nghỉ chỉ tạo lùi tối đa ${LEAVE_BACKDATE_DAYS} ngày`
  return null
}
