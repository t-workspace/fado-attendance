/**
 * FR-020 — quy tắc điểm có phiên bản (ADR-009) + giới hạn cứng (BR-016, PROPOSAL Phụ lục A.12). Hàm thuần.
 * Giới hạn cứng nằm trong code, chỉ đổi bằng sửa code: cấu hình sai cũng không làm điểm "bùng nổ".
 */
import { z } from "zod"

export const BOX_TIERS = ["COMMON", "GOOD", "RARE", "JACKPOT"] as const
export type BoxTierValue = (typeof BOX_TIERS)[number]

/** Tổng trọng số bảng xác suất: 10.000 = 100% (đơn vị 0,01%). */
export const WEIGHT_TOTAL = 10_000

const int = (max = 100_000) => z.number().int().min(0).max(max)

export const rewardConfigSchema = z.object({
  /** Bảng xác suất hộp điểm (A.5) — `weight` theo 0,01% (7000 = 70%) */
  boxTiers: z
    .array(z.object({ tier: z.enum(BOX_TIERS), min: int().min(1), max: int().min(1), weight: int(WEIGHT_TOTAL) }))
    .min(1)
    .max(4),
  /** Trần điểm hộp / người / tháng */
  monthlyBoxCap: int(),
  jackpot: z.object({ perUser: int(), perCompany: int() }),
  /** Bậc dư công (A.6): phút dư ≥ `minMinutes` → `points` */
  overtimeBrackets: z.array(z.object({ minMinutes: int(24 * 60).min(1), points: int().min(1) })).min(1).max(10),
  overtimeDailyCap: int(),
  overtimeMonthlyCap: int(),
  /** Mốc chuỗi (A.4) trong một chu kỳ `streakCycle` ngày; sau chu kỳ đầu lặp lại (25 → mốc 5…) */
  streakMilestones: z.array(z.object({ days: int(366).min(1), points: int().min(1) })).min(1).max(20),
  streakCycle: int(366).min(1),
  /** Hạng tháng (A.7) — dùng ở M5 */
  tiers: z.object({
    DIAMOND: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
    GOLD: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
    SILVER: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
  }),
  tierMinDays: int(31),
  firstMonthMinDays: int(31),
  /** 1 điểm ≈ bao nhiêu đồng (A.8) */
  pointValueVnd: int().min(1),
  /** Trần tổng mọi nguồn / người / tháng */
  totalMonthlyCap: int(),
})

export type RewardConfig = z.infer<typeof rewardConfigSchema>

/** PROPOSAL Phụ lục A.12 — chỉ đổi bằng sửa code. */
export const HARD_LIMITS = {
  boxSinglePoints: 20,
  jackpotPoints: 50,
  jackpotPerUser: 1,
  jackpotPerCompany: 10,
  expectedBoxPerDay: 8,
  monthlyBoxCap: 200,
  overtimeDaily: 15,
  overtimeMonthly: 200,
  milestonePoints: 500,
  cycleTotal: 1_000,
  tierPoints: 300,
  totalMonthly: 1_500,
} as const

/** Quy tắc v1 — PROPOSAL Phụ lục A.4–A.7, A.12 (seed trong migration `reward_rules_ledger`). */
export const DEFAULT_RULES: RewardConfig = {
  boxTiers: [
    { tier: "COMMON", min: 2, max: 4, weight: 7000 },
    { tier: "GOOD", min: 5, max: 8, weight: 2500 },
    { tier: "RARE", min: 10, max: 15, weight: 450 },
    { tier: "JACKPOT", min: 50, max: 50, weight: 50 },
  ],
  monthlyBoxCap: 150,
  jackpot: { perUser: 1, perCompany: 5 },
  overtimeBrackets: [
    { minMinutes: 11, points: 2 },
    { minMinutes: 31, points: 5 },
    { minMinutes: 61, points: 8 },
    { minMinutes: 91, points: 12 },
  ],
  overtimeDailyCap: 12,
  overtimeMonthlyCap: 150,
  streakMilestones: [
    { days: 5, points: 50 },
    { days: 10, points: 100 },
    { days: 15, points: 200 },
    { days: 20, points: 300 },
  ],
  streakCycle: 20,
  tiers: {
    DIAMOND: { minRate: 1, maxCorrections: 0, points: 200 },
    GOLD: { minRate: 0.95, maxCorrections: 1, points: 120 },
    SILVER: { minRate: 0.85, maxCorrections: null, points: 50 },
  },
  tierMinDays: 10,
  firstMonthMinDays: 8,
  pointValueVnd: 100,
  totalMonthlyCap: 1_500,
}

/** Kỳ vọng điểm hộp mỗi ngày đúng giờ = Σ xác suất × trung bình khoảng (A.5: ≈ 4,5). */
export function expectedBoxPoints(c: Pick<RewardConfig, "boxTiers">): number {
  return c.boxTiers.reduce((s, t) => s + (t.weight / WEIGHT_TOTAL) * ((t.min + t.max) / 2), 0)
}

/** Tổng điểm mốc trong một chu kỳ (A.4: 650). */
export function cycleTotal(c: Pick<RewardConfig, "streakMilestones" | "streakCycle">): number {
  return c.streakMilestones.filter((m) => m.days <= c.streakCycle).reduce((s, m) => s + m.points, 0)
}

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",")
const over = (rule: string, actual: number) => `Vượt giới hạn cứng: ${rule} (đang là ${fmt(actual)})`

/**
 * BR-016 — kiểm cấu trúc hợp lý + giới hạn cứng. `null` = hợp lệ; ngược lại là câu báo lỗi đầu tiên.
 * AC-069 "kỳ vọng ≤ 8", AC-070 "một lần quay ≤ 20".
 */
export function checkRules(c: RewardConfig): string | null {
  const H = HARD_LIMITS
  const tiers = c.boxTiers.map((t) => t.tier)
  if (new Set(tiers).size !== tiers.length) return "Mỗi loại hộp chỉ được khai một lần"
  const weights = c.boxTiers.reduce((s, t) => s + t.weight, 0)
  if (weights !== WEIGHT_TOTAL) return `Tổng xác suất các hộp phải bằng 100% (đang là ${fmt(weights / 100)}%)`
  for (const t of c.boxTiers) {
    if (t.min > t.max) return `Hộp ${t.tier}: điểm thấp nhất lớn hơn điểm cao nhất`
    if (t.tier === "JACKPOT") {
      if (t.max > H.jackpotPoints) return over(`Jackpot ≤ ${H.jackpotPoints}`, t.max)
    } else if (t.max > H.boxSinglePoints) {
      return over(`một lần quay ≤ ${H.boxSinglePoints}`, t.max)
    }
  }
  const expected = expectedBoxPoints(c)
  if (expected > H.expectedBoxPerDay) return over(`kỳ vọng ≤ ${H.expectedBoxPerDay} điểm/ngày`, expected)
  if (c.monthlyBoxCap > H.monthlyBoxCap) return over(`điểm hộp/tháng ≤ ${H.monthlyBoxCap}`, c.monthlyBoxCap)
  if (c.jackpot.perUser > H.jackpotPerUser) return over(`Jackpot ≤ ${H.jackpotPerUser} lần/người/tháng`, c.jackpot.perUser)
  if (c.jackpot.perCompany > H.jackpotPerCompany) return over(`Jackpot ≤ ${H.jackpotPerCompany} lần/công ty/tháng`, c.jackpot.perCompany)

  const brackets = c.overtimeBrackets
  for (let i = 1; i < brackets.length; i++) {
    if (brackets[i]!.minMinutes <= brackets[i - 1]!.minMinutes) return "Bậc dư công phải tăng dần theo số phút"
  }
  const maxBracket = Math.max(...brackets.map((b) => b.points))
  if (c.overtimeDailyCap > H.overtimeDaily) return over(`dư công ≤ ${H.overtimeDaily} điểm/ngày`, c.overtimeDailyCap)
  if (maxBracket > H.overtimeDaily) return over(`dư công ≤ ${H.overtimeDaily} điểm/ngày`, maxBracket)
  if (c.overtimeMonthlyCap > H.overtimeMonthly) return over(`dư công ≤ ${H.overtimeMonthly} điểm/tháng`, c.overtimeMonthlyCap)

  const days = c.streakMilestones.map((m) => m.days)
  if (new Set(days).size !== days.length) return "Mỗi mốc chuỗi chỉ được khai một lần"
  if (days.some((d) => d > c.streakCycle)) return "Mốc chuỗi phải nằm trong một chu kỳ"
  const maxMilestone = Math.max(...c.streakMilestones.map((m) => m.points))
  if (maxMilestone > H.milestonePoints) return over(`một mốc chuỗi ≤ ${H.milestonePoints}`, maxMilestone)
  if (cycleTotal(c) > H.cycleTotal) return over(`tổng mốc một chu kỳ ≤ ${H.cycleTotal}`, cycleTotal(c))

  const maxTier = Math.max(c.tiers.DIAMOND.points, c.tiers.GOLD.points, c.tiers.SILVER.points)
  if (maxTier > H.tierPoints) return over(`hạng tháng ≤ ${H.tierPoints}`, maxTier)
  if (c.totalMonthlyCap > H.totalMonthly) return over(`tổng mọi nguồn ≤ ${H.totalMonthly} điểm/người/tháng`, c.totalMonthlyCap)
  return null
}

/** Đọc `config` jsonb đã lưu (đã kiểm khi lưu; đọc lại vẫn kiểm để không tin dữ liệu sửa tay). */
export function parseRules(json: unknown): RewardConfig {
  const c = rewardConfigSchema.parse(json)
  const err = checkRules(c)
  if (err) throw new Error(`Quy tắc điểm trong database không hợp lệ: ${err}`)
  return c
}
