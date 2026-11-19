/**
 * FR-011 — tính công một ngày (hàm thuần, không gọi database — ADR-007 tính khi đọc, không lưu kết quả).
 * BR-007 phút làm thực · BR-008 phân loại ngày + công 0 / 0,5 / 1 (A-37) · BR-009 ngày làm việc · BR-031 giờ VN ·
 * BR-038 đi làm ngày nghỉ có đơn đã duyệt. Ký hiệu theo PROPOSAL Phụ lục A.13 (X, M, ½, P, P½, CT, L, V; hậu tố ·BC ·SC)
 * + LC (làm ngày nghỉ, tính công), TC (tăng ca ngày nghỉ).
 *
 * **Quy tắc v3 — từ 19/11/2026 (PO 18/11):** công tính theo buổi. Buổi sáng (giờ vào → nghỉ trưa, mặc định 08:30–12:00) và
 * buổi chiều (hết nghỉ trưa → giờ về, mặc định 13:00–17:30), mỗi buổi 0,5 công:
 * - Có mặt buổi sáng = vào trước 12:00 và ra sau 08:30; có mặt buổi chiều = vào trước 17:30 và ra sau 13:00.
 * - Đi muộn = vào sau giờ bắt đầu của buổi đầu tiên có mặt; về sớm = ra trước giờ kết thúc của buổi cuối cùng có mặt.
 *   Đi muộn / về sớm chỉ đánh dấu và ghi số phút, không trừ công (không còn hạn vào muộn 10:15).
 * - Giờ làm (`workMinutes`) chỉ tính trong khung giờ quy định, trừ nghỉ trưa, tối đa 8 tiếng/ngày. Ra sau 12:00 vẫn chỉ là
 *   đủ buổi sáng, vào trước 13:00 vẫn tính từ 13:00. Đến sớm trước 08:30 / ở lại sau 17:30 là dư công (`overtimeMinutes`).
 * Ngày trước 19/11/2026 giữ cách tính cũ (480 / 240 phút, hạn vào muộn) để công đã chốt / chuỗi đã trả không đổi.
 */

import { startOfLocalDay } from "@/lib/time"
import { isWorkday, type CalendarEntry } from "./workday"
import { DEFAULT_WORK_RULES, defaultRulesFor, FULL_DAY, HALF_DAY, isV3, minuteOfDay, splitDayMinutes, workMinutesBetween, type WorkRules } from "./work-minutes"

export const FULL_DAY_MINUTES = FULL_DAY
export const HALF_DAY_MINUTES = HALF_DAY
/** Vào ≤ giờ vào theo quy định (08:30 từ 14/11; 09:00 trước đó — Q-01) là đúng giờ; so theo phút, bỏ giây [Giả định]. HR đổi ở SCR-023 (M12-02). */
export const ON_TIME_LIMIT = DEFAULT_WORK_RULES.workStart

export type EventSourceKind = "PASSKEY" | "DEVICE_EXCEPTION" | "CORRECTION" | "INCIDENT"
export type DayEvent = { kind: "IN" | "OUT"; occurredAt: Date; source: EventSourceKind }
export type DayPartValue = "FULL" | "AM" | "PM"
/** BR-038 — đơn làm ngày nghỉ đã duyệt: tính công theo buổi (làm theo ca) hoặc tăng ca */
export type OffdayModeValue = "SHIFT" | "OVERTIME"

export type DayStatus =
  | "ON_TIME" // Đúng giờ — X
  | "FULL" // Đủ công qua bù công / sự cố, không muộn / sớm — X
  | "LATE" // Đi muộn, đủ công — M
  | "EARLY_LEAVE" // Về sớm, đủ công (v3) — M
  | "HALF" // Nửa ngày — ½ (v3: có mặt một buổi; trước 19/11: 240–479 phút hoặc vào sau hạn vào muộn)
  | "SHORT" // Thiếu công — V, 0 công (v3: có chấm nhưng không có mặt buổi nào)
  | "MISSING_OUT" // Thiếu chấm ra (có vào, hết ngày không có ra)
  | "ABSENT" // Vắng — V
  | "LEAVE" // Nghỉ phép cả ngày — P
  | "LEAVE_HALF" // Nghỉ phép nửa ngày — P½
  | "TRIP" // Công tác — CT (đơn đã duyệt: không chấm, ghi giờ làm theo quy định)
  | "WFH" // Làm việc tại nhà cả ngày — WFH (đơn đã duyệt: không chấm, ghi giờ làm theo quy định)
  | "WFH_HALF" // WFH một buổi — WFH½: buổi WFH 0,5 công, buổi kia chấm ở văn phòng như nghỉ nửa ngày
  | "HOLIDAY" // Lễ / nghỉ bù — L
  | "OFFDAY_SHIFT" // Đi làm ngày nghỉ, đơn "tính công" đã duyệt — LC, công theo buổi (BR-038)
  | "OFFDAY_OT" // Đi làm ngày nghỉ, đơn "tăng ca" đã duyệt — TC, ghi giờ tăng ca (BR-038)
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
  /** Đơn nghỉ phép đã duyệt (FR-033, M9-01); "HALF" = nửa ngày không rõ buổi (dữ liệu cũ / test) */
  leave?: "FULL" | "HALF" | "AM" | "PM" | null
  /** Đơn công tác đã duyệt (FR-034, M9-02) */
  trip?: boolean
  /** Đơn làm việc tại nhà đã duyệt (BR-033 sửa 16/11): cả ngày → không chấm, 1 công; một buổi → buổi đó 0,5 công, buổi kia chấm như thường */
  wfh?: DayPartValue | null
  /** Đơn làm ngày nghỉ đã duyệt (BR-038) */
  offday?: OffdayModeValue | null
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
  /** Giờ thật (ghi đúng giờ chấm, kể cả trước giờ vào / sau đóng chấm) */
  inAt: Date | null
  outAt: Date | null
  /** Phút làm thực (BR-007); null khi chưa đủ vào + ra */
  workMinutes: number | null
  /** Dư công (phút): v3 = đến sớm trước giờ vào + ở lại sau giờ về; trước 19/11 = phần vượt 480 phút */
  overtimeMinutes: number
  /** Phút còn thiếu để đủ 480 (khi có vào + ra) */
  missingMinutes: number
  late: boolean
  /** Số phút đi muộn so với giờ bắt đầu buổi đầu tiên có mặt (0 = không muộn) */
  lateMinutes: number
  /** v3 — về sớm: ra trước giờ kết thúc của buổi cuối cùng có mặt */
  early: boolean
  earlyMinutes: number
  /** Chỉ ngày trước 19/11/2026: vào sau hạn vào muộn (mất buổi sáng — M12-03). v3 luôn false */
  tooLate: boolean
  after20h: boolean
  /** Ngày tính là "Đúng giờ" cho chuỗi (FR-016) */
  onTime: boolean
  calendarName: string | null
  /** Có đơn WFH đã duyệt (cả ngày hoặc một buổi) — BR-033 */
  wfh: boolean
  /** BR-038 — ngày nghỉ có đơn làm ngày nghỉ đã duyệt và có chấm vào + ra */
  offday: OffdayModeValue | null
  /** BR-038 — phút làm thực của ngày tăng ca ngày nghỉ (từ lúc vào tới lúc ra, trừ nghỉ trưa); 0 = không tăng ca */
  offdayMinutes: number
  /** Nguồn của lần vào / lần ra được dùng (sheet "Chi tiết" — A.13) */
  inSource: EventSourceKind | null
  outSource: EventSourceKind | null
}

const SUFFIX: Partial<Record<EventSourceKind, DaySuffix>> = { CORRECTION: "BC", INCIDENT: "SC" }

/** Chấm "hợp lệ" để được Đúng giờ: nhân viên tự chấm (Passkey hoặc ngoại lệ thiết bị — BR-008). Không có chấm hộ (bỏ 16/11/2026). */
function selfValid(e: DayEvent) {
  return e.source === "PASSKEY" || e.source === "DEVICE_EXCEPTION"
}

/** v3 — buổi có mặt + đi muộn / về sớm của một cặp vào–ra (phút trong ngày). `skip`: buổi đã có đơn (nghỉ / WFH nửa ngày). */
export function sessionsOf(inMin: number, outMin: number, r: WorkRules, skip: "AM" | "PM" | null = null) {
  const am = skip !== "AM" && inMin < r.lunchStart && outMin > r.workStart
  const pm = skip !== "PM" && inMin < r.workEnd && outMin > r.lunchEnd
  const startOf = am ? r.workStart : pm ? r.lunchEnd : null
  const endOf = pm ? r.workEnd : am ? r.lunchStart : null
  const lateMinutes = startOf !== null ? Math.max(0, inMin - startOf) : 0
  const earlyMinutes = endOf !== null ? Math.max(0, endOf - outMin) : 0
  return { am, pm, credit: ((am ? 0.5 : 0) + (pm ? 0.5 : 0)) as 0 | 0.5 | 1, lateMinutes, earlyMinutes }
}

/** v3 — đi muộn khi mới có lần vào (đang làm): so với buổi sáng nếu vào trước nghỉ trưa, ngược lại so với buổi chiều. */
const provisionalLate = (inMin: number, r: WorkRules) => Math.max(0, inMin - (inMin < r.lunchStart ? r.workStart : r.lunchEnd))

export function computeDay(input: DayInput): DayResult {
  const { date, today, timeZone, calendar = null } = input
  const rules = input.rules ?? defaultRulesFor(date)
  const v3 = isV3(date)
  const ins = input.events.filter((e) => e.kind === "IN").sort((a, b) => +a.occurredAt - +b.occurredAt)
  const outs = input.events.filter((e) => e.kind === "OUT").sort((a, b) => +a.occurredAt - +b.occurredAt)
  const firstIn = ins[0] ?? null
  const lastOut = outs.at(-1) ?? null // BR-006: ra nhiều lần lấy lần cuối (dữ liệu cũ; từ 14/11 mỗi ngày một lần ra)

  const workday = isWorkday(date, calendar)
  const used = [firstIn, lastOut].filter((e): e is DayEvent => !!e)
  const suffixes = [...new Set(used.map((e) => SUFFIX[e.source]).filter((s): s is DaySuffix => !!s))]

  const inMin = firstIn ? minuteOfDay(firstIn.occurredAt, timeZone) : null
  const outMin = lastOut ? minuteOfDay(lastOut.occurredAt, timeZone) : null
  const contradictory = !!(firstIn && lastOut && lastOut.occurredAt < firstIn.occurredAt)
  const complete = inMin !== null && outMin !== null && !contradictory

  let workMinutes: number | null = null
  let after20h = false
  let overtimeMinutes = 0
  if (complete) {
    const w = workMinutesBetween(inMin, outMin, rules, v3 ? "workStart" : "checkOpen")
    after20h = w.after20h
    if (v3) {
      // v3: giờ làm chỉ trong khung giờ quy định (tối đa 8 tiếng); đến sớm / ở lại muộn là dư công riêng
      const s = splitDayMinutes(inMin, outMin, rules)
      workMinutes = s.minutes
      overtimeMinutes = s.extra
    } else {
      workMinutes = w.minutes
      overtimeMinutes = Math.max(0, w.minutes - FULL_DAY_MINUTES)
    }
  }
  const lateMinutes = inMin === null ? 0 : v3 ? provisionalLate(inMin, rules) : Math.max(0, inMin - rules.workStart)

  const base = {
    date, workday, suffixes, inAt: firstIn?.occurredAt ?? null, outAt: lastOut?.occurredAt ?? null,
    workMinutes, overtimeMinutes, missingMinutes: workMinutes === null ? 0 : Math.max(0, FULL_DAY_MINUTES - workMinutes),
    late: lateMinutes > 0, lateMinutes, early: false, earlyMinutes: 0,
    tooLate: !v3 && inMin !== null && inMin > rules.lateLimit,
    after20h, onTime: false, calendarName: calendar?.name ?? null, wfh: !!input.wfh, offday: null, offdayMinutes: 0,
    inSource: firstIn?.source ?? null, outSource: lastOut?.source ?? null,
  } satisfies Omit<DayResult, "status" | "credit" | "symbol">
  const r = (status: DayStatus, credit: DayResult["credit"], symbol: string, extra: Partial<DayResult> = {}): DayResult => ({
    ...base, status, credit, symbol, ...extra,
  })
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
      workMinutes: minutes, overtimeMinutes: 0, missingMinutes: 0, late: false, lateMinutes: 0, tooLate: false, after20h: false,
    }
  }

  // BR-009 — ngày không làm việc: lần chấm vẫn ghi nhận; chỉ tính khi có đơn làm ngày nghỉ đã duyệt (BR-038)
  if (!workday) {
    const holiday = calendar?.kind === "HOLIDAY" || calendar?.kind === "COMPENSATORY_OFF"
    const off = (): DayResult => (holiday ? r("HOLIDAY", 1, "L") : r("DAY_OFF", 0, ""))
    if (!input.offday || !complete) return off()
    const noFlags = { late: false, lateMinutes: 0, tooLate: false, missingMinutes: 0 }
    if (input.offday === "OVERTIME") {
      // Tăng ca: giờ làm thực từ lúc vào (không cắt về giờ vào theo quy định), trừ nghỉ trưa; L vẫn 1 công theo luật
      const minutes = workMinutesBetween(inMin, outMin, rules, "checkOpen").minutes
      if (minutes <= 0) return off()
      return r("OFFDAY_OT", holiday ? 1 : 0, "TC", { ...noFlags, offday: "OVERTIME", offdayMinutes: minutes, workMinutes: minutes })
    }
    // Tính công (làm theo ca / đổi ngày nghỉ): công theo buổi như ngày làm việc; ngày lễ đã là 1 công nên không cộng thêm
    if (holiday) return off()
    const s = sessionsOf(inMin, outMin, rules)
    if (s.credit === 0) return off()
    return r("OFFDAY_SHIFT", s.credit, "LC", { ...noFlags, offday: "SHIFT" })
  }

  if (input.trip) return assumed("TRIP", 1, "CT", rules.workStart, rules.workEnd)
  if (input.leave === "FULL") return r("LEAVE", 0, "P")
  if (input.wfh === "FULL") return assumed("WFH", 1, "WFH", rules.workStart, rules.workEnd)
  if (date > today) return r("UPCOMING", 0, "")
  const ended = date < today

  if (contradictory || (!firstIn && lastOut)) return r("NEEDS_REVIEW", 0, "V")
  // WFH một buổi: buổi WFH 0,5 công (giờ theo quy định); buổi còn lại chấm ở văn phòng → +0,5
  const wfhHalf = input.wfh === "AM" || input.wfh === "PM"
  const wfhSpan = input.wfh === "AM" ? ([rules.workStart, rules.lunchStart] as const) : ([rules.lunchEnd, rules.workEnd] as const)
  const leaveHalf = input.leave === "HALF" || input.leave === "AM" || input.leave === "PM"
  if (!firstIn) {
    if (wfhHalf) return ended ? assumed("WFH_HALF", 0.5, "WFH½", ...wfhSpan) : r("NOT_CHECKED_IN", 0, "")
    if (leaveHalf) return ended ? r("LEAVE_HALF", 0, "P½") : r("NOT_CHECKED_IN", 0, "")
    return ended ? r("ABSENT", 0, "V") : r("NOT_CHECKED_IN", 0, "")
  }
  if (!lastOut) return !ended ? r("IN_PROGRESS", 0, "") : wfhHalf ? r("WFH_HALF", 0.5, "WFH½") : r("MISSING_OUT", 0, "V")

  return v3 ? v3Tail() : legacyTail()

  /** Quy tắc v3 (từ 19/11/2026): công theo buổi, đi muộn / về sớm chỉ đánh dấu. */
  function v3Tail(): DayResult {
    const skip = input.wfh === "AM" || input.leave === "AM" ? "AM" : input.wfh === "PM" || input.leave === "PM" ? "PM" : null
    const s = sessionsOf(inMin!, outMin!, rules, skip)
    const flags = { late: s.lateMinutes > 0, lateMinutes: s.lateMinutes, early: s.earlyMinutes > 0, earlyMinutes: s.earlyMinutes }
    if (wfhHalf) return r("WFH_HALF", s.credit > 0 ? 1 : 0.5, "WFH½", flags)
    // Nửa ngày phép không rõ buổi (dữ liệu cũ): buổi nào có mặt cũng được 0,5
    if (leaveHalf) return r("LEAVE_HALF", s.credit > 0 ? 0.5 : 0, "P½", flags)
    if (s.credit === 1) {
      if (flags.late) return r("LATE", 1, "M", flags)
      if (flags.early) return r("EARLY_LEAVE", 1, "M", flags)
      return used.every(selfValid) ? r("ON_TIME", 1, "X", { ...flags, onTime: true }) : r("FULL", 1, "X", flags)
    }
    if (s.credit === 0.5) return r("HALF", 0.5, "½", flags)
    return r("SHORT", 0, "V", flags)
  }

  /** Trước 19/11/2026: 480 / 240 phút, hạn vào muộn (M12-03) — giữ nguyên để công các ngày cũ không đổi. */
  function legacyTail(): DayResult {
    const minutes = workMinutes ?? 0
    if (wfhHalf) return r("WFH_HALF", minutes >= HALF_DAY_MINUTES ? 1 : 0.5, "WFH½")
    if (leaveHalf) return r("LEAVE_HALF", minutes >= HALF_DAY_MINUTES ? 0.5 : 0, "P½")
    // M12-03 — vào sau hạn vào muộn: mất buổi sáng, ở lại muộn không bù được; đủ 4 tiếng → ½ công
    if (base.tooLate) return minutes >= HALF_DAY_MINUTES ? r("HALF", 0.5, "½") : r("SHORT", 0, "V")
    if (minutes >= FULL_DAY_MINUTES) {
      if (base.late) return r("LATE", 1, "M")
      return used.every(selfValid) ? r("ON_TIME", 1, "X", { onTime: true }) : r("FULL", 1, "X")
    }
    if (minutes >= HALF_DAY_MINUTES) return r("HALF", 0.5, "½")
    return r("SHORT", 0, "V")
  }
}

/** "X·BC" — ký hiệu chính + hậu tố (A.13). */
export function daySymbol(d: Pick<DayResult, "symbol" | "suffixes">): string {
  return d.symbol ? [d.symbol, ...d.suffixes].join("·") : ""
}
