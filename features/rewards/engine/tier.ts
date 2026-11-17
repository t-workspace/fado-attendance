/**
 * FR-017, FR-018 — hạng chuyên cần tháng (BR-015, PROPOSAL Phụ lục A.7). Hàm thuần, tính từ ngày công (`computeDay`)
 * — tạm tính khi đọc (ADR-007), chốt một lần sau khi hết tháng (snapshot `monthly_tiers`, A-51).
 *
 * Ngày phải đi làm = ngày làm việc (từ ngày bắt đầu dùng app) − nghỉ phép duyệt − công tác duyệt.
 * Tỉ lệ = ngày Đúng giờ / ngày phải đi làm.
 * [Giả định] "Vắng" = ngày có ký hiệu V trên bảng công (vắng, thiếu công < 4 tiếng, thiếu chấm ra, cần HR kiểm tra) —
 * cùng ký hiệu nhân viên thấy ở lịch công; bù công được duyệt chuyển ngày đó thành X·BC (không còn V).
 * [Giả định] "Bù công" = ngày có hậu tố ·BC. Nửa ngày phép (P½) không tính vào ngày phải đi làm, như phép cả ngày.
 * PO 17/11 (quy tắc v2, `tierNoAbsence = false`): chỉ xét tỉ lệ đúng giờ — 💎 ≥ 90%, 🥇 ≥ 80%, 🥈 ≥ 70%; ngày vắng / bù công
 * chỉ là ngày không đúng giờ. Ngày sự cố (·SC) không tính vào ngày phải đi làm (PROPOSAL A.14 "không mất điểm hạng").
 */
import type { DayResult } from "@/features/attendance/engine/compute-day"
import type { RewardConfig } from "./rules"

export const TIERS = ["DIAMOND", "GOLD", "SILVER"] as const
export type TierLevel = (typeof TIERS)[number]
export type TierValue = TierLevel | "NONE"

/** Tháng đầu dùng app: ngưỡng "≥ 8 ngày phải đi làm" thay cho 10 (A-34). */
export const FIRST_MONTH = "2026-11-01"

export type TierDay = Pick<DayResult, "date" | "workday" | "status" | "symbol" | "suffixes" | "onTime"> & { wfh?: boolean }
export type TierConfig = Pick<RewardConfig, "tiers" | "tierMinDays" | "firstMonthMinDays" | "tierNoAbsence">

export type TierStats = {
  /** Ngày phải đi làm đã kết thúc (tạm tính: tới hôm qua, hoặc hôm nay nếu đã chấm ra) */
  requiredDays: number
  onTimeDays: number
  corrections: number
  absences: number
  /** Ngày làm việc còn lại trong tháng (kể cả hôm nay nếu chưa xong) — giả định chưa có phép */
  remainingDays: number
}

const EPS = 1e-9

/** Vai trò của một ngày với hạng. */
function dayKind(d: TierDay): "required" | "excluded" | "remaining" {
  if (!d.workday) return "excluded" // Ngày nghỉ hằng tuần, lễ, nghỉ bù
  // Sự cố hệ thống HR đã bù hàng loạt (BR-024): lỗi không phải của nhân viên — không cộng, không trừ
  if (d.suffixes.includes("SC")) return "excluded"
  // Ngày WFH đúng giờ (BR-033): như chuỗi — không cộng, không trừ; WFH mà đi muộn / thiếu công vẫn tính
  if (d.wfh && d.onTime) return "excluded"
  switch (d.status) {
    case "LEAVE":
    case "LEAVE_HALF":
    case "TRIP":
    case "WFH": // BR-033 sửa 16/11 — không chấm nên không tính vào ngày phải đi làm
    case "WFH_HALF":
    case "HOLIDAY":
    case "DAY_OFF":
      return "excluded"
    case "UPCOMING":
    case "IN_PROGRESS":
    case "NOT_CHECKED_IN":
      return "remaining"
    default:
      return "required"
  }
}

/** Đếm ngày của tháng (các ngày đã lọc từ ngày bắt đầu dùng app). */
export function tierStats(days: TierDay[]): TierStats {
  const s: TierStats = { requiredDays: 0, onTimeDays: 0, corrections: 0, absences: 0, remainingDays: 0 }
  for (const d of days) {
    const k = dayKind(d)
    if (k === "remaining") s.remainingDays++
    if (k !== "required") continue
    s.requiredDays++
    if (d.onTime) s.onTimeDays++
    if (d.suffixes.includes("BC")) s.corrections++
    if (d.symbol === "V") s.absences++
  }
  return s
}

export const minDaysFor = (month: string, c: TierConfig) => (month === FIRST_MONTH ? c.firstMonthMinDays : c.tierMinDays)

/** Số ngày Đúng giờ tối thiểu để đạt `tier` khi tháng có `required` ngày phải đi làm. */
export const onTimeNeeded = (tier: TierLevel, required: number, c: TierConfig) => Math.ceil(c.tiers[tier].minRate * required - EPS)

/** Đạt điều kiện của một hạng (chưa xét ngưỡng số ngày). */
export function meets(tier: TierLevel, s: Pick<TierStats, "requiredDays" | "onTimeDays" | "corrections" | "absences">, c: TierConfig) {
  const rule = c.tiers[tier]
  if (s.requiredDays <= 0 || (c.tierNoAbsence && s.absences > 0)) return false
  if (rule.maxCorrections !== null && s.corrections > rule.maxCorrections) return false
  return s.onTimeDays >= onTimeNeeded(tier, s.requiredDays, c)
}

export type TierDecision = {
  tier: TierValue
  points: number
  /** NOT_ENOUGH_DAYS: dưới ngưỡng số ngày phải đi làm (AC-065); ABSENT: có ngày vắng */
  reason: "OK" | "NOT_ENOUGH_DAYS" | "ABSENT" | "BELOW"
}

/** FR-018 — hạng chốt của tháng đã kết thúc (AC-064 → AC-066). */
export function decideTier(s: TierStats, month: string, c: TierConfig): TierDecision {
  if (s.requiredDays < minDaysFor(month, c)) return { tier: "NONE", points: 0, reason: "NOT_ENOUGH_DAYS" }
  if (c.tierNoAbsence && s.absences > 0) return { tier: "NONE", points: 0, reason: "ABSENT" }
  const tier = TIERS.find((t) => meets(t, s, c))
  return tier ? { tier, points: c.tiers[tier].points, reason: "OK" } : { tier: "NONE", points: 0, reason: "BELOW" }
}

export type TierPreview = {
  /** Hạng theo các ngày đã qua (AC-061, AC-062) — "tạm tính" */
  tier: TierValue
  stats: TierStats
  /** Ngày phải đi làm dự kiến cả tháng = đã qua + còn lại */
  projectedDays: number
  minDays: number
  enoughDays: boolean
  /** Hạng cao nhất trên hạng hiện tại còn đạt được nếu đúng giờ mọi ngày còn lại; `need` = số ngày Đúng giờ nữa */
  next: { tier: TierLevel; need: number } | null
  /** Số ngày Đúng giờ nữa để giữ hạng hiện tại tới cuối tháng (null khi chưa có hạng) */
  keepNeed: number | null
}

/** FR-017 — hạng tạm tính + "còn thiếu để lên hạng". */
export function previewTier(s: TierStats, month: string, c: TierConfig): TierPreview {
  const minDays = minDaysFor(month, c)
  const projectedDays = s.requiredDays + s.remainingDays
  const enoughDays = projectedDays >= minDays
  const current = enoughDays && !(c.tierNoAbsence && s.absences > 0) ? (TIERS.find((t) => meets(t, s, c)) ?? "NONE") : "NONE"

  // Đúng giờ mọi ngày còn lại thì cuối tháng được bao nhiêu (giả định không thêm bù công / vắng)
  const best = { ...s, requiredDays: projectedDays, onTimeDays: s.onTimeDays + s.remainingDays }
  const above = current === "NONE" ? TIERS : TIERS.slice(0, TIERS.indexOf(current))
  const reachable = enoughDays ? above.find((t) => meets(t, best, c)) : undefined
  const next = reachable ? { tier: reachable, need: Math.max(0, onTimeNeeded(reachable, projectedDays, c) - s.onTimeDays) } : null
  const keepNeed = current === "NONE" ? null : Math.max(0, onTimeNeeded(current, projectedDays, c) - s.onTimeDays)

  return { tier: current, stats: s, projectedDays, minDays, enoughDays, next, keepNeed }
}
