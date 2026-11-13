/**
 * FR-014, FR-015, BR-016 — hộp điểm, dư công, trần (hàm thuần, test theo AC). Không gọi database.
 */
import type { BoxTierValue, RewardConfig } from "./rules"

/** Sinh số nguyên ngẫu nhiên trong [0, n) — ở server dùng `crypto.randomInt` (BR-010). */
export type RandInt = (n: number) => number

/**
 * BR-010 — quay hộp theo bảng xác suất. `jackpotAllowed = false` (đã trúng trong tháng / công ty đủ lượt) thì bỏ hộp Jackpot
 * khỏi bảng và chia lại xác suất cho các hộp còn lại (AC-045: không bao giờ ra Jackpot).
 */
export function drawBox(c: Pick<RewardConfig, "boxTiers">, opts: { jackpotAllowed: boolean }, rand: RandInt): { tier: BoxTierValue; points: number } {
  const table = c.boxTiers.filter((t) => t.weight > 0 && (opts.jackpotAllowed || t.tier !== "JACKPOT"))
  const total = table.reduce((s, t) => s + t.weight, 0)
  if (!table.length || total <= 0) throw new Error("Bảng xác suất hộp điểm trống")
  let r = rand(total)
  const pick = table.find((t) => (r -= t.weight) < 0) ?? table.at(-1)!
  return { tier: pick.tier, points: pick.min + rand(pick.max - pick.min + 1) }
}

/** Phần còn lại của một trần: cắt `amount` cho không vượt `cap` khi đã có `used`. */
export function capAmount(amount: number, used: number, cap: number): { amount: number; capped: boolean } {
  const room = Math.max(0, cap - used)
  return amount > room ? { amount: room, capped: true } : { amount, capped: false }
}

/** BR-012 — điểm theo bậc dư công (0–10 phút: 0; 11–30: 2; 31–60: 5; 61–90: 8; > 90: 12; trần ngày). */
export function overtimeBracketPoints(excessMinutes: number, c: Pick<RewardConfig, "overtimeBrackets" | "overtimeDailyCap">): number {
  let points = 0
  for (const b of c.overtimeBrackets) if (excessMinutes >= b.minMinutes) points = b.points
  return Math.min(points, c.overtimeDailyCap)
}

/**
 * BR-012 — điểm dư công cần ghi thêm cho một ngày bằng **chênh lệch** (chấm ra lần 2 chỉ ghi phần tăng).
 * `monthOther` = điểm dư công các ngày khác trong tháng; `alreadyDay` = đã ghi cho ngày này.
 */
export function overtimeDelta(input: {
  workMinutes: number
  monthOther: number
  alreadyDay: number
  config: Pick<RewardConfig, "overtimeBrackets" | "overtimeDailyCap" | "overtimeMonthlyCap">
}): { target: number; delta: number; capped: boolean } {
  const { workMinutes, monthOther, alreadyDay, config } = input
  const bracket = overtimeBracketPoints(Math.max(0, workMinutes - 480), config)
  const t = capAmount(bracket, monthOther, config.overtimeMonthlyCap)
  return { target: t.amount, delta: Math.max(0, t.amount - alreadyDay), capped: t.capped }
}

export const TOTAL_CAP_REASON = "Chạm trần tổng tháng"
