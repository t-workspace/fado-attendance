/**
 * FR-011 — tính công một ngày (hàm thuần, không gọi database — ADR-007 tính khi đọc, không lưu kết quả).
 * BR-007 phút làm thực · BR-008 phân loại ngày + công 0 / 0,5 / 1 (A-37) · BR-009 ngày làm việc · BR-031 giờ VN.
 * Ký hiệu theo PROPOSAL Phụ lục A.13 (X, M, ½, P, P½, CT, L, V; hậu tố ·BC ·SC).
 */

import { startOfLocalDay } from "@/lib/time"
import { isWorkday, type CalendarEntry } from "./workday"
import { DEFAULT_WORK_RULES, defaultRulesFor, FULL_DAY, HALF_DAY, minuteOfDay, workMinutesBetween, type WorkRules } from "./work-minutes"

export const FULL_DAY_MINUTES = FULL_DAY
export const HALF_DAY_MINUTES = HALF_DAY
/** Vào ≤ giờ vào theo quy định (08:30 từ 14/11; 09:00 trước đó — Q-01) là đúng giờ; so theo phút, bỏ giây [Giả định]. HR đổi ở SCR-023 (M12-02). */
export const ON_TIME_LIMIT = DEFAULT_WORK_RULES.workStart

export type EventSourceKind = "PASSKEY" | "DEVICE_EXCEPTION" | "CORRECTION" | "INCIDENT"
export type DayEvent = { kind: "IN" | "OUT"; occurredAt: Date; source: EventSourceKind }

export type DayStatus =
  | "ON_TIME" // Đúng giờ — X
  | "FULL" // Đủ công (vào ≤ 09:00, ≥ 480 phút nhưng qua bù công / sự cố) — X
  | "LATE" // Đi muộn (vào sau giờ vào theo quy định, ≥ 480 phút) — M
  | "HALF" // Nửa ngày (240–479 phút, hoặc vào sau hạn vào muộn — M12-03) — ½
  | "SHORT" // Thiếu công (< 240 phút) — V, 0 công
  | "MISSING_OUT" // Thiếu chấm ra (có vào, hết ngày không có ra)
  | "ABSENT" // Vắng — V
  | "LEAVE" // Nghỉ phép cả ngày — P
  | "LEAVE_HALF" // Nghỉ phép nửa ngày — P½
  | "TRIP" // Công tác — CT (đơn đã duyệt: không chấm, ghi giờ làm theo quy định)
  | "WFH" // Làm việc tại nhà cả ngày — WFH (đơn đã duyệt: không chấm, ghi giờ làm theo quy định)
  | "WFH_HALF" // WFH một buổi — WFH½: buổi WFH 0,5 công, buổi kia chấm ở văn phòng như nghỉ nửa ngày
  | "HOLIDAY" // Lễ / nghỉ bù — L
  | "NEEDS_REVIEW" // Cần HR kiểm tra (giờ ra trước giờ vào — UC-005 E1)
  | "IN_PROGRESS" // Đang làm (hôm nay, đã vào, chưa ra)
  | "NOT_CHECKED_IN" // Chưa chấm (hôm nay, chưa vào)
  | "DAY_OFF" // Ngày nghỉ hằng tuần (Chủ nhật; Thứ 7 trước 14/11/2026) không phải ngày làm bù
  | "UPCOMING" // Ngày chưa tới

export type DaySuffix = "BC" | "SC"

export type DayInput = {
  /** Ngày công "YYYY-MM-DD" (giờ VN) */
  date: string
  /** Hôm nay "YYYY-MM-DD" (giờ VN) — để biết ngày đã kết thúc chưa (Thiếu chấm ra / Vắng) */
  today: string
  timeZone: string
  calendar?: CalendarEntry | null
  /** Sự kiện còn hiệu lực (chưa voided) của ngày đó */
  events: DayEvent[]
  /** Đơn nghỉ phép đã duyệt (FR-033, M9-01) */
  leave?: "FULL" | "HALF" | null
  /** Đơn công tác đã duyệt (FR-034, M9-02) */
  trip?: boolean
  /** Đơn làm việc tại nhà đã duyệt (BR-033 sửa 16/11): cả ngày → không chấm, 1 công; một buổi → buổi đó 0,5 công, buổi kia chấm như thường */
  wfh?: "FULL" | "AM" | "PM" | null
  /** Mốc giờ của ngày đó (HR cấu hình — M12-02); thiếu → mặc định theo ngày (`defaultRulesFor`) */
  rules?: WorkRules
}

export type DayResult = {
  date: string
  workday: boolean
  status: DayStatus
  /** Số công của ngày (L = 1 theo luật; P = 0) */
  credit: 0 | 0.5 | 1
  /** Ký hiệu chính A.13; "" = không ký hiệu (ngày nghỉ cuối tuần, chưa tới, đang làm) */
  symbol: string
  suffixes: DaySuffix[]
  /** Giờ thật (ghi đúng giờ chấm, kể cả trước 07:30 / sau 20:00) */
  inAt: Date | null
  outAt: Date | null
  /** Phút làm thực trong khung 07:30–20:00 trừ 12:00–13:00 (BR-007); null khi chưa đủ vào + ra */
  workMinutes: number | null
  /** Phút còn thiếu để đủ 480 (khi có vào + ra) */
  missingMinutes: number
  late: boolean
  /** Vào sau hạn vào muộn (mặc định 10:15 — nửa buổi sáng 08:30–12:00): mất buổi sáng, tối đa ½ công (M12-03) */
  tooLate: boolean
  after20h: boolean
  /** Ngày tính là "Đúng giờ" cho chuỗi (FR-016) */
  onTime: boolean
  calendarName: string | null
  /** Có đơn WFH đã duyệt (cả ngày hoặc một buổi) — BR-033 */
  wfh: boolean
  /** Nguồn của lần vào / lần ra được dùng (sheet "Chi tiết" — A.13) */
  inSource: EventSourceKind | null
  outSource: EventSourceKind | null
}

const SUFFIX: Partial<Record<EventSourceKind, DaySuffix>> = { CORRECTION: "BC", INCIDENT: "SC" }

/** Chấm "hợp lệ" để được Đúng giờ: nhân viên tự chấm (Passkey hoặc ngoại lệ thiết bị — BR-008). Không có chấm hộ (bỏ 16/11/2026). */
function selfValid(e: DayEvent) {
  return e.source === "PASSKEY" || e.source === "DEVICE_EXCEPTION"
}

export function computeDay(input: DayInput): DayResult {
  const { date, today, timeZone, calendar = null } = input
  const rules = input.rules ?? defaultRulesFor(date)
  const ins = input.events.filter((e) => e.kind === "IN").sort((a, b) => +a.occurredAt - +b.occurredAt)
  const outs = input.events.filter((e) => e.kind === "OUT").sort((a, b) => +a.occurredAt - +b.occurredAt)
  const firstIn = ins[0] ?? null
  const lastOut = outs.at(-1) ?? null // BR-006: ra nhiều lần lấy lần cuối

  const workday = isWorkday(date, calendar)
  const used = [firstIn, lastOut].filter((e): e is DayEvent => !!e)
  const suffixes = [...new Set(used.map((e) => SUFFIX[e.source]).filter((s): s is DaySuffix => !!s))]

  let workMinutes: number | null = null
  let after20h = false
  let late = false
  let tooLate = false
  const contradictory = !!(firstIn && lastOut && lastOut.occurredAt < firstIn.occurredAt)
  if (firstIn && lastOut && !contradictory) {
    const w = workMinutesBetween(minuteOfDay(firstIn.occurredAt, timeZone), minuteOfDay(lastOut.occurredAt, timeZone), rules)
    workMinutes = w.minutes
    after20h = w.after20h
  }
  if (firstIn) {
    const inMin = minuteOfDay(firstIn.occurredAt, timeZone)
    late = inMin > rules.workStart
    tooLate = inMin > rules.lateLimit
  }

  const base = {
    date, workday, suffixes, inAt: firstIn?.occurredAt ?? null, outAt: lastOut?.occurredAt ?? null,
    workMinutes, missingMinutes: workMinutes === null ? 0 : Math.max(0, FULL_DAY_MINUTES - workMinutes),
    late, tooLate, after20h, onTime: false, calendarName: calendar?.name ?? null, wfh: !!input.wfh,
    inSource: firstIn?.source ?? null, outSource: lastOut?.source ?? null,
  }
  const r = (status: DayStatus, credit: DayResult["credit"], symbol: string): DayResult => ({ ...base, status, credit, symbol })
  /**
   * BR-026, BR-033 (PO 16/11/2026) — đơn công tác / WFH đã duyệt: không chấm công; ghi nhận làm đủ giờ theo quy định
   * (mặc định 08:30–17:30, HR đặt ở SCR-023). Bỏ qua lần chấm (nếu có). Không hộp điểm, không dư công; chuỗi giữ.
   */
  const assumed = (status: DayStatus, credit: DayResult["credit"], symbol: string, from: number, to: number): DayResult => {
    const start = startOfLocalDay(date, timeZone)!.getTime()
    const at = (m: number) => new Date(start + m * 60_000)
    const minutes = workMinutesBetween(from, to, rules).minutes
    return {
      ...base, status, credit, symbol, suffixes: [], inAt: at(from), outAt: at(to), inSource: null, outSource: null,
      workMinutes: minutes, missingMinutes: 0, late: false, tooLate: false, after20h: false,
    }
  }

  // BR-009 — ngày không làm việc: lần chấm vẫn ghi nhận nhưng không tính công (A-42)
  if (!workday) {
    // Lễ / nghỉ bù: L = 1 công theo luật (A.13); Thứ 7 / Chủ nhật: 0 công, không ký hiệu (AC-038)
    return calendar?.kind === "HOLIDAY" || calendar?.kind === "COMPENSATORY_OFF" ? r("HOLIDAY", 1, "L") : r("DAY_OFF", 0, "")
  }

  if (input.trip) return assumed("TRIP", 1, "CT", rules.workStart, rules.workEnd)
  if (input.leave === "FULL") return r("LEAVE", 0, "P")
  if (input.wfh === "FULL") return assumed("WFH", 1, "WFH", rules.workStart, rules.workEnd)
  if (date > today) return r("UPCOMING", 0, "")
  const ended = date < today

  if (contradictory || (!firstIn && lastOut)) return r("NEEDS_REVIEW", 0, "V")
  // WFH một buổi: buổi WFH 0,5 công (giờ theo quy định); buổi còn lại chấm ở văn phòng, đủ 4 tiếng → +0,5
  const wfhHalf = input.wfh === "AM" || input.wfh === "PM"
  const wfhSpan = input.wfh === "AM" ? ([rules.workStart, rules.lunchStart] as const) : ([rules.lunchEnd, rules.workEnd] as const)
  if (!firstIn) {
    if (wfhHalf) return ended ? assumed("WFH_HALF", 0.5, "WFH½", ...wfhSpan) : r("NOT_CHECKED_IN", 0, "")
    if (input.leave === "HALF") return ended ? r("LEAVE_HALF", 0, "P½") : r("NOT_CHECKED_IN", 0, "")
    return ended ? r("ABSENT", 0, "V") : r("NOT_CHECKED_IN", 0, "")
  }
  if (!lastOut) return !ended ? r("IN_PROGRESS", 0, "") : wfhHalf ? r("WFH_HALF", 0.5, "WFH½") : r("MISSING_OUT", 0, "V")

  const minutes = workMinutes ?? 0
  if (wfhHalf) return r("WFH_HALF", minutes >= HALF_DAY_MINUTES ? 1 : 0.5, "WFH½")
  if (input.leave === "HALF") return r("LEAVE_HALF", minutes >= HALF_DAY_MINUTES ? 0.5 : 0, "P½")
  // M12-03 — vào sau hạn vào muộn: mất buổi sáng, ở lại muộn không bù được; đủ 4 tiếng → ½ công
  if (tooLate) return minutes >= HALF_DAY_MINUTES ? r("HALF", 0.5, "½") : r("SHORT", 0, "V")
  if (minutes >= FULL_DAY_MINUTES) {
    if (late) return r("LATE", 1, "M")
    const ok = used.every(selfValid)
    return ok ? { ...r("ON_TIME", 1, "X"), onTime: true } : r("FULL", 1, "X")
  }
  if (minutes >= HALF_DAY_MINUTES) return r("HALF", 0.5, "½")
  return r("SHORT", 0, "V")
}

/** "X·BC" — ký hiệu chính + hậu tố (A.13). */
export function daySymbol(d: Pick<DayResult, "symbol" | "suffixes">): string {
  return d.symbol ? [d.symbol, ...d.suffixes].join("·") : ""
}
