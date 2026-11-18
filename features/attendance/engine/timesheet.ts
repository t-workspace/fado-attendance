/**
 * FR-035 / FR-036 / FR-037 — tổng hợp tháng (hàm thuần): cột tổng của bảng công theo PROPOSAL Phụ lục A.13
 * (Tổng công, ngày phép, số lần đi muộn, tổng phút thiếu, tổng phút dư, số lần bù công). Cột "số lần chấm hộ" bỏ 16/11/2026 cùng chức năng chấm hộ.
 * Cùng một hàm cho màn hình (SCR-007, SCR-015) và file Excel (API-043) để số khớp nhau (AC-112).
 */
import { FULL_DAY_MINUTES, type DayResult } from "./compute-day"
import { addDays, isYmd, monthEnd, monthStart } from "./workday"

export type MonthSummary = {
  /** Tổng công (X, M = 1; ½, P½ làm = 0,5; CT = 1; L = 1; LC theo buổi; P, V = 0) */
  credit: number
  /** Ngày phép (P = 1, P½ = 0,5) */
  leaveDays: number
  lateCount: number
  /** Số lần về sớm (quy tắc v3 — từ 19/11/2026) */
  earlyCount: number
  /** Tổng phút thiếu so với 480 của các ngày có vào + ra (không tính ngày nửa phép) */
  missingMinutes: number
  /** Tổng phút làm vượt 480 */
  overtimeMinutes: number
  correctionCount: number
  incidentCount: number
  tripDays: number
  absentDays: number
  /** BR-038 — ngày nghỉ đi làm có đơn "tính công" (LC) — công đã cộng vào `credit` */
  offdayShiftDays: number
  /** BR-038 — tổng phút tăng ca ngày nghỉ (TC) để HR tính lương tăng ca */
  offdayOtMinutes: number
}

const EMPTY: MonthSummary = {
  credit: 0, leaveDays: 0, lateCount: 0, earlyCount: 0, missingMinutes: 0, overtimeMinutes: 0,
  correctionCount: 0, incidentCount: 0, tripDays: 0, absentDays: 0, offdayShiftDays: 0, offdayOtMinutes: 0,
}

/**
 * Phần một ngày đóng góp vào cột tổng. Ngày `null` = trước ngày bắt đầu dùng app (BR-015) và ngày sau `today` (lễ chưa tới
 * không cộng công giữa tháng) → toàn 0. Sheet "Chi tiết" của file Excel ghi đúng các số này để công thức cột tổng khớp màn hình.
 */
export function dayTotals(d: DayResult | null, today?: string): MonthSummary {
  const s = { ...EMPTY }
  if (!d || (today && d.date > today)) return s
  s.credit = d.credit
  if (d.status === "LEAVE") s.leaveDays = 1
  if (d.status === "LEAVE_HALF") s.leaveDays = 0.5
  if (d.status === "TRIP") s.tripDays = 1
  if (d.workday && ["ABSENT", "MISSING_OUT", "SHORT", "NEEDS_REVIEW"].includes(d.status)) s.absentDays = 1
  if (d.workday && d.late && d.inAt && d.status !== "LEAVE_HALF") s.lateCount = 1
  if (d.workday && d.early && d.status !== "LEAVE_HALF") s.earlyCount = 1
  if (d.status === "OFFDAY_SHIFT") s.offdayShiftDays = 1
  s.offdayOtMinutes = d.offdayMinutes
  if (d.workday && d.workMinutes !== null && d.status !== "LEAVE_HALF") {
    s.missingMinutes = d.missingMinutes
    s.overtimeMinutes = Math.max(0, d.workMinutes - FULL_DAY_MINUTES)
  }
  if (d.suffixes.includes("BC")) s.correctionCount = 1
  if (d.suffixes.includes("SC")) s.incidentCount = 1
  return s
}

/** Cộng `dayTotals` của mọi ngày trong kỳ; bảng công xuất sau khi hết kỳ thì đủ cả kỳ. */
export function summarizeMonth(days: (DayResult | null)[], today?: string): MonthSummary {
  const s = { ...EMPTY }
  for (const d of days) {
    const t = dayTotals(d, today)
    for (const k of Object.keys(s) as (keyof MonthSummary)[]) s[k] += t[k]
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

// ===== Kỳ công 28 → 27 (BR-036, PO 16/11/2026) — chỉ cho bảng công, Excel, lịch công và khoá đơn; phần thưởng theo tháng dương lịch =====

/** Ngày chốt công hằng tháng: kỳ "tháng M" = 28/(M−1) → 27/M; từ ngày 28 là kỳ mới. */
export const PERIOD_CLOSE_DAY = 27

/** Kỳ công "YYYY-MM" → [28 tháng trước, 27 tháng này]; sai → null. */
export function periodBounds(month: string): { from: string; to: string } | null {
  if (!monthBounds(month)) return null
  const to = `${month}-${String(PERIOD_CLOSE_DAY).padStart(2, "0")}`
  return { from: addDays(`${shiftMonth(month, -1)}-${PERIOD_CLOSE_DAY}`, 1), to }
}

/** Ngày "YYYY-MM-DD" thuộc kỳ công nào ("YYYY-MM"): ngày ≤ 27 → tháng đó, ngày ≥ 28 → tháng sau. */
export const periodOf = (ymd: string) => (Number(ymd.slice(8, 10)) <= PERIOD_CLOSE_DAY ? ymd.slice(0, 7) : shiftMonth(ymd.slice(0, 7), 1))

/** "kỳ công tháng 12/2026 (28/11 → 27/12)" */
export function periodTitle(month: string) {
  const b = periodBounds(month)
  if (!b) return monthTitle(month)
  const dm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`
  return `kỳ công ${monthTitle(month)} (${dm(b.from)} → ${dm(b.to)})`
}

/** Ngày cuối của kỳ đã chốt gần nhất: từ ngày 28 → 27 tháng này, trước đó → 27 tháng trước. Ngày ≤ mốc này đã khoá (BR-036). */
export const lockedThrough = (today: string) => periodBounds(shiftMonth(periodOf(today), -1))!.to

/** Ngày thuộc kỳ đã chốt (không tạo / hủy / duyệt đơn, không khai báo sự cố cho ngày này). */
export const isLocked = (ymd: string, today: string) => ymd <= lockedThrough(today)

/** 4,5 · 0,5 (STYLE_DESIGN §7: dấu phẩy thập phân) */
export const formatNumber = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(n)
