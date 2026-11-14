/**
 * FR-035 / FR-036 / FR-037 — tổng hợp tháng (hàm thuần): cột tổng của bảng công theo PROPOSAL Phụ lục A.13
 * (Tổng công, ngày phép, số lần đi muộn, tổng phút thiếu, tổng phút dư, số lần bù công, số lần chấm hộ).
 * Cùng một hàm cho màn hình (SCR-007, SCR-015) và file Excel (API-043) để số khớp nhau (AC-112).
 */
import { FULL_DAY_MINUTES, type DayResult } from "./compute-day"
import { addDays, isYmd, monthEnd, monthStart } from "./workday"

export type MonthSummary = {
  /** Tổng công (X, M = 1; ½, P½ làm = 0,5; CT = 1; L = 1; P, V = 0) */
  credit: number
  /** Ngày phép (P = 1, P½ = 0,5) */
  leaveDays: number
  lateCount: number
  /** Tổng phút thiếu so với 480 của các ngày có vào + ra (không tính ngày nửa phép) */
  missingMinutes: number
  /** Tổng phút làm vượt 480 */
  overtimeMinutes: number
  correctionCount: number
  proxyCount: number
  incidentCount: number
  tripDays: number
  absentDays: number
}

const EMPTY: MonthSummary = {
  credit: 0, leaveDays: 0, lateCount: 0, missingMinutes: 0, overtimeMinutes: 0,
  correctionCount: 0, proxyCount: 0, incidentCount: 0, tripDays: 0, absentDays: 0,
}

/**
 * Ngày `null` = trước ngày bắt đầu dùng app (BR-015) — bỏ qua. Ngày sau `today` chưa tính (lễ chưa tới không cộng công
 * giữa tháng); bảng công xuất sau khi hết tháng thì đủ cả tháng.
 */
export function summarizeMonth(days: (DayResult | null)[], today?: string): MonthSummary {
  const s = { ...EMPTY }
  for (const d of days) {
    if (!d || (today && d.date > today)) continue
    s.credit += d.credit
    if (d.status === "LEAVE") s.leaveDays += 1
    if (d.status === "LEAVE_HALF") s.leaveDays += 0.5
    if (d.status === "TRIP") s.tripDays += 1
    if (d.workday && ["ABSENT", "MISSING_OUT", "SHORT", "NEEDS_REVIEW"].includes(d.status)) s.absentDays += 1
    if (d.workday && d.late && d.inAt && d.status !== "LEAVE_HALF") s.lateCount += 1
    if (d.workday && d.workMinutes !== null && d.status !== "LEAVE_HALF") {
      s.missingMinutes += d.missingMinutes
      s.overtimeMinutes += Math.max(0, d.workMinutes - FULL_DAY_MINUTES)
    }
    if (d.suffixes.includes("BC")) s.correctionCount += 1
    if (d.suffixes.includes("CH")) s.proxyCount += 1
    if (d.suffixes.includes("SC")) s.incidentCount += 1
  }
  s.credit = Math.round(s.credit * 10) / 10
  return s
}

/** "YYYY-MM" hợp lệ → [ngày đầu, ngày cuối]; sai → null. */
export function monthBounds(month: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month) || !isYmd(`${month}-01`)) return null
  return { from: monthStart(`${month}-01`), to: monthEnd(`${month}-01`) }
}

/** Tháng trước / sau của "YYYY-MM". */
export const shiftMonth = (month: string, n: number) => {
  let d = `${month}-01`
  for (let i = 0; i < Math.abs(n); i++) d = n > 0 ? addDays(monthEnd(d), 1) : monthStart(addDays(d, -1))
  return d.slice(0, 7)
}

/** "tháng 11/2026" */
export const monthTitle = (month: string) => `tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`

/** 4,5 · 0,5 (STYLE_DESIGN §7: dấu phẩy thập phân) */
export const formatNumber = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(n)
