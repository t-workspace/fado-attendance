/** Nhãn dùng chung client/server cho MOD-04 — thuật ngữ BRD 7.1, STYLE_DESIGN §7 (không import code server). */

import type { BoxTierValue } from "./engine/rules"

export const BOX_TIER: Record<BoxTierValue, string> = {
  COMMON: "Thường",
  GOOD: "Khá",
  RARE: "Hiếm ✨",
  JACKPOT: "Jackpot 🎉",
}

export const BOX_STATUS = {
  PENDING: "Treo",
  CREDITED: "Đã cộng",
  CANCELLED: "Đã hủy",
} as const

export type PointSourceValue = "BOX" | "OVERTIME" | "STREAK" | "TIER" | "ADJUSTMENT" | "REDEMPTION"

export const POINT_SOURCE: Record<PointSourceValue, string> = {
  BOX: "Hộp điểm",
  OVERTIME: "Dư công",
  STREAK: "Mốc chuỗi",
  TIER: "Hạng tháng",
  ADJUSTMENT: "Điều chỉnh",
  REDEMPTION: "Đổi quà",
}

/** "Mốc chuỗi 5" (AC-054), "Hộp điểm"… */
export function pointSourceLabel(t: { source: PointSourceValue; streakLevel?: number | null }): string {
  return t.source === "STREAK" && t.streakLevel ? `${POINT_SOURCE.STREAK} ${t.streakLevel}` : POINT_SOURCE[t.source]
}

/** "1.234" (STYLE_DESIGN §7: dấu chấm hàng nghìn). */
export const formatPoints = (n: number) => new Intl.NumberFormat("vi-VN").format(n)

/** "+6", "−20" */
export const signedPoints = (n: number) => (n > 0 ? `+${formatPoints(n)}` : `−${formatPoints(-n)}`)

/** Hạng chuyên cần tháng (BR-015, BRD 7.1) */
export const TIER_LABEL = {
  DIAMOND: "💎 Kim cương",
  GOLD: "🥇 Vàng",
  SILVER: "🥈 Bạc",
  NONE: "Chưa có hạng",
} as const

/** "tháng 11" từ "2026-11-01" */
export const monthLabel = (month: string) => `tháng ${Number(month.slice(5, 7))}`

export const MSG_BOX_MONTH_CAP = "Đã chạm trần điểm hộp tháng này"
export const MSG_TOTAL_CAP = "Chạm trần tổng tháng"
