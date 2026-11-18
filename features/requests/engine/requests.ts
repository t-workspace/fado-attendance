/**
 * MOD-03 — quy tắc thuần của đơn: nghỉ phép (BR-025), làm việc tại nhà (BR-033, PO 14/11/2026), công tác (BR-026),
 * bù công (BR-022), làm ngày nghỉ (BR-038, PO 18/11/2026). Ngày là "YYYY-MM-DD" giờ VN (BR-031). Không gọi database — test được độc lập.
 */
import { DAY_END, DAY_START, formatHm } from "@/features/attendance/engine/work-minutes"
import { addDays, isWorkday, isYmd, type CalendarEntry } from "@/features/attendance/engine/workday"

export type DayPart = "FULL" | "AM" | "PM"
/** Đơn theo khoảng ngày (có kiểm trùng chéo) */
export type RangeKind = "LEAVE" | "WFH" | "TRIP"
/** OFFDAY — đơn làm ngày nghỉ (Chủ nhật / lễ / nghỉ bù), một ngày (BR-038) */
export type RequestKind = RangeKind | "CORRECTION" | "OFFDAY"

export const REQUEST_KINDS = ["LEAVE", "WFH", "TRIP", "CORRECTION", "OFFDAY"] as const satisfies readonly RequestKind[]
export const isRangeKind = (k: RequestKind): k is RangeKind => k !== "CORRECTION" && k !== "OFFDAY"

/** Một đơn tối đa 31 ngày (CHECK trong migration). */
export const MAX_RANGE_DAYS = 31
/** Đơn nghỉ / công tác được tạo lùi tối đa 30 ngày (nghỉ ốm đột xuất, công tác gấp báo sau) [Giả định]. */
export const LEAVE_BACKDATE_DAYS = 30
/** Đơn tạo trước tối đa 90 ngày [Giả định]. */
export const AHEAD_DAYS = 90
/** Buổi sáng = trước 12:00, buổi chiều = từ 12:00 (giờ VN). */
export const NOON_MINUTE = 12 * 60
/** BR-022 — đơn bù công tạo trong 3 ngày làm việc kể từ ngày cần bù (A-46). */
export const CORRECTION_DEADLINE_WORKDAYS = 3

export const rangesOverlap = (aFrom: string, aTo: string, bFrom: string, bTo: string) => aFrom <= bTo && bFrom <= aTo

/** Hai phần ngày có trùng không — sáng + chiều thì không trùng. */
export const partsOverlap = (a: DayPart, b: DayPart) => a === "FULL" || b === "FULL" || a === b

/** Hai đơn có trùng buổi không (BR-025, BR-026, BR-033). Đơn công tác luôn là cả ngày. */
export function requestsOverlap(a: { from: string; to: string; part: DayPart }, b: { from: string; to: string; part: DayPart }) {
  return rangesOverlap(a.from, a.to, b.from, b.to) && partsOverlap(a.part, b.part)
}

/** Buổi của một thời điểm theo phút trong ngày (giờ VN). */
export const sessionOf = (minuteOfDay: number): "AM" | "PM" => (minuteOfDay < NOON_MINUTE ? "AM" : "PM")

/** Đơn phần `part` có phủ buổi `session` không. */
export const coversSession = (part: DayPart, session: "AM" | "PM") => part === "FULL" || part === session

export type RangeInput = { kind: RangeKind; from: string; to: string; part: DayPart; today: string }

/** Kiểm khoảng ngày của đơn. Trả câu lỗi tiếng Việt, `null` = hợp lệ. */
export function rangeError({ kind, from, to, part, today }: RangeInput): string | null {
  if (!isYmd(from) || !isYmd(to)) return "Ngày không hợp lệ"
  if (from > to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc"
  if (part !== "FULL" && from !== to) return "Đơn nửa ngày chỉ chọn một ngày"
  if (kind === "TRIP" && part !== "FULL") return "Đơn công tác tính theo cả ngày"
  if (addDays(from, MAX_RANGE_DAYS) < to) return `Một đơn tối đa ${MAX_RANGE_DAYS + 1} ngày`
  if (to > addDays(today, AHEAD_DAYS)) return `Chỉ tạo đơn trước tối đa ${AHEAD_DAYS} ngày`
  if (kind === "WFH" && from < today) return "Đơn làm việc tại nhà phải bắt đầu từ hôm nay trở đi"
  if (from < addDays(today, -LEAVE_BACKDATE_DAYS)) return `Đơn chỉ tạo lùi tối đa ${LEAVE_BACKDATE_DAYS} ngày`
  return null
}

/** "HH:mm" → phút trong ngày; sai định dạng → null. */
export function parseHm(s: string | null | undefined): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(s ?? "")
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}

/** Số ngày làm việc trong (from, to] — để kiểm hạn bù công (BR-022). */
export function workdaysAfter(from: string, to: string, isWorkday: (ymd: string) => boolean): number {
  let n = 0
  for (let d = addDays(from, 1); d <= to && n < 400; d = addDays(d, 1)) if (isWorkday(d)) n++
  return n
}

export type CorrectionInput = {
  workDate: string
  /** "HH:mm" giờ VN, có thể trống (bù một chiều) */
  inTime?: string | null
  outTime?: string | null
  today: string
  /** Phút hiện tại trong ngày (giờ VN) — không bù giờ chưa tới */
  nowMinute: number
  isWorkday: (ymd: string) => boolean
  /** BR-038 — ngày nghỉ có đơn làm ngày nghỉ đang chờ / đã duyệt: được bù công như ngày làm việc */
  offday?: boolean
  /** Khung chấm của ngày cần bù (M12-02 — HR cấu hình); thiếu → khung mặc định (05:00–23:59 từ 19/11/2026) */
  window?: { open: number; close: number }
}

export type OffdayInput = { workDate: string; mode: "SHIFT" | "OVERTIME"; today: string; calendar?: CalendarEntry | null }

/**
 * BR-038 — kiểm đơn làm ngày nghỉ: chỉ ngày không làm việc (Chủ nhật, lễ, nghỉ bù); tạo trước tối đa 90 ngày hoặc báo sau
 * tối đa 30 ngày (như đơn nghỉ). Ngày lễ / nghỉ bù đã là 1 công theo luật → chỉ chọn Tăng ca. `null` = hợp lệ.
 */
export function offdayError(i: OffdayInput): string | null {
  if (!isYmd(i.workDate)) return "Ngày không hợp lệ"
  if (isWorkday(i.workDate, i.calendar ?? null)) return "Ngày đã chọn là ngày làm việc — đơn này chỉ cho Chủ nhật, ngày lễ, nghỉ bù"
  if (i.workDate > addDays(i.today, AHEAD_DAYS)) return `Chỉ tạo đơn trước tối đa ${AHEAD_DAYS} ngày`
  if (i.workDate < addDays(i.today, -LEAVE_BACKDATE_DAYS)) return `Đơn chỉ tạo lùi tối đa ${LEAVE_BACKDATE_DAYS} ngày`
  const holiday = i.calendar?.kind === "HOLIDAY" || i.calendar?.kind === "COMPENSATORY_OFF"
  if (holiday && i.mode === "SHIFT") return "Ngày lễ / nghỉ bù đã được tính 1 công — chọn Tăng ca"
  return null
}

/** BR-022 — kiểm đơn bù công. Trả câu lỗi tiếng Việt, `null` = hợp lệ. */
export function correctionError(c: CorrectionInput): string | null {
  if (!isYmd(c.workDate)) return "Ngày cần bù không hợp lệ"
  if (c.workDate > c.today) return "Không bù công cho ngày chưa tới"
  if (!c.isWorkday(c.workDate) && !c.offday) return "Ngày cần bù không phải ngày làm việc (đi làm ngày nghỉ thì tạo đơn Làm ngày nghỉ trước)"
  if (workdaysAfter(c.workDate, c.today, c.isWorkday) > CORRECTION_DEADLINE_WORKDAYS) return "Đã quá 3 ngày làm việc"
  const inMin = c.inTime ? parseHm(c.inTime) : null
  const outMin = c.outTime ? parseHm(c.outTime) : null
  if ((c.inTime && inMin === null) || (c.outTime && outMin === null)) return "Giờ không hợp lệ"
  if (inMin === null && outMin === null) return "Nhập ít nhất giờ vào hoặc giờ ra"
  const open = c.window?.open ?? DAY_START, close = c.window?.close ?? DAY_END
  for (const m of [inMin, outMin]) if (m !== null && (m < open || m > close)) return `Giờ phải trong ${formatHm(open)}–${formatHm(close)}`
  if (inMin !== null && outMin !== null && inMin >= outMin) return "Giờ vào phải trước giờ ra"
  if (c.workDate === c.today && Math.max(inMin ?? 0, outMin ?? 0) > c.nowMinute) return "Giờ đề nghị chưa tới"
  return null
}
