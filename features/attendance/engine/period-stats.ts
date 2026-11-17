/**
 * SCR-002 — thống kê kỳ công của một người (PO 17/11), hàm thuần trên kết quả `computeDay` của các ngày đã qua trong kỳ.
 * - Giờ làm: tổng phút làm thực (ngày công tác / WFH đã duyệt tính theo giờ ghi nhận — BR-026, BR-033).
 * - Công: tổng công (0 / 0,5 / 1).
 * - Thiếu công: mỗi ngày làm việc đã kết thúc, phần công còn thiếu = 1 − công − phần nghỉ phép (P = 1, P½ = 0,5).
 *   Hôm nay chỉ tính khi đã có kết quả cuối (đã chấm ra hoặc hết ngày) — đang làm / chưa chấm không bị coi là thiếu.
 */
import type { DayResult } from "./compute-day"

export type PeriodStats = { workMinutes: number; credit: number; missingCredit: number }

type StatDay = Pick<DayResult, "date" | "workday" | "status" | "credit" | "workMinutes">

const OPEN = new Set(["IN_PROGRESS", "NOT_CHECKED_IN", "UPCOMING"])

export function periodStats(days: StatDay[], today: string): PeriodStats {
  let workMinutes = 0
  let credit = 0
  let missing = 0
  for (const d of days) {
    if (d.date > today) continue
    workMinutes += d.workMinutes ?? 0
    credit += d.credit
    if (!d.workday || OPEN.has(d.status)) continue
    const leave = d.status === "LEAVE" ? 1 : d.status === "LEAVE_HALF" ? 0.5 : 0
    missing += Math.max(0, 1 - leave - d.credit)
  }
  return { workMinutes, credit, missingCredit: missing }
}
