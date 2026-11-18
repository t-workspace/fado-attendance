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
  /** Thưởng mốc chuỗi (A.4) trong một chu kỳ `streakCycle` ngày; sau chu kỳ đầu lặp lại (25 → mốc 5…) */
  streakMilestones: z.array(z.object({ days: int(366).min(1), points: int().min(1) })).min(1).max(20),
  streakCycle: int(366).min(1),
  /**
   * PO 17/11 (v2): chuỗi "bắt đầu" từ ngày đúng giờ liên tiếp thứ `streakStartDays`; từ ngày đó **mỗi ngày** cộng
   * `streakDailyPoints` (cộng thêm thưởng mốc nếu trùng mốc). Mặc định = cách tính v1 (chỉ thưởng mốc) để phiên bản cũ
   * trong database vẫn đọc đúng.
   */
  streakStartDays: int(30).min(1).default(1),
  streakDailyPoints: int().default(0),
  /** Hạng tháng (A.7) */
  tiers: z.object({
    DIAMOND: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
    GOLD: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
    SILVER: z.object({ minRate: z.number().min(0).max(1), maxCorrections: int().nullable(), points: int() }),
  }),
  /** v1: có ngày Vắng (V) là không xét hạng. v2 (PO 17/11): `false` — chỉ xét tỉ lệ đúng giờ, ngày vắng là ngày không đúng giờ */
  tierNoAbsence: z.boolean().default(true),
  tierMinDays: int(31),
  firstMonthMinDays: int(31),
  /** 1 điểm ≈ bao nhiêu đồng (A.8) */
  pointValueVnd: int().min(1),
  /** Trần tổng mọi nguồn / người / tháng */
  totalMonthlyCap: int(),
})

export type RewardConfig = z.infer<typeof rewardConfigSchema>

/**
 * PROPOSAL Phụ lục A.12 — chỉ đổi bằng sửa code. PO 18/11/2026 (BR-016 sửa): hộp quà random thấp nhất +5 (hoặc +10), cao nhất
 * 50–100 (trúng số, tỉ lệ hiếm) → nới trần một lần quay 40, Jackpot 100, kỳ vọng 12 điểm/ngày, hộp 300 điểm/tháng.
 */
export const HARD_LIMITS = {
  boxSinglePoints: 40,
  jackpotPoints: 100,
  jackpotPerUser: 1,
  jackpotPerCompany: 10,
  expectedBoxPerDay: 12,
  monthlyBoxCap: 300,
  overtimeDaily: 15,
  overtimeMonthly: 200,
  milestonePoints: 500,
  streakDailyPoints: 20,
  cycleTotal: 1_000,
  tierPoints: 300,
  totalMonthly: 1_500,
} as const

/** Quy tắc v1 — PROPOSAL Phụ lục A.4–A.7, A.12 (seed trong migration `reward_rules_ledger`, hiệu lực 01/11 → 17/11/2026). */
export const RULES_V1: RewardConfig = {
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
  streakStartDays: 1,
  streakDailyPoints: 0,
  tiers: {
    DIAMOND: { minRate: 1, maxCorrections: 0, points: 200 },
    GOLD: { minRate: 0.95, maxCorrections: 1, points: 120 },
    SILVER: { minRate: 0.85, maxCorrections: null, points: 50 },
  },
  tierNoAbsence: true,
  tierMinDays: 10,
  firstMonthMinDays: 8,
  pointValueVnd: 100,
  totalMonthlyCap: 1_500,
}

/**
 * Quy tắc v2 — PO 17/11/2026 (seed trong migration `reward_rules_v2`, hiệu lực từ 18/11/2026); quy tắc đang áp dụng.
 * Chuỗi: từ ngày đúng giờ liên tiếp thứ 3, mỗi ngày +10; thêm thưởng mốc 5 / 10 / 15 / 20 ngày = 50 / 100 / 150 / 200, lặp mỗi
 * 20 ngày (một vòng ≈ 680, gần ngân sách v1 = 650). Hạng tháng: chỉ xét tỉ lệ đúng giờ — 💎 ≥ 90%, 🥇 ≥ 80%, 🥈 ≥ 70%;
 * không còn điều kiện "không vắng", không giới hạn bù công (ngày vắng / bù công đã là ngày không đúng giờ).
 */
export const DEFAULT_RULES: RewardConfig = {
  ...RULES_V1,
  streakMilestones: [
    { days: 5, points: 50 },
    { days: 10, points: 100 },
    { days: 15, points: 150 },
    { days: 20, points: 200 },
  ],
  streakCycle: 20,
  streakStartDays: 3,
  streakDailyPoints: 10,
  tiers: {
    DIAMOND: { minRate: 0.9, maxCorrections: null, points: 200 },
    GOLD: { minRate: 0.8, maxCorrections: null, points: 120 },
    SILVER: { minRate: 0.7, maxCorrections: null, points: 50 },
  },
  tierNoAbsence: false,
}

/**
 * Quy tắc v3 — PO 18/11/2026 (seed trong migration `reward_rules_v3_box_band`, hiệu lực từ 19/11/2026): hộp quà random
 * thường +5 → +10 (70%), khá +11 → +20 (24%), hiếm +21 → +40 (5,5%), trúng số +50 → +100 (0,5%) — kỳ vọng ≈ 11 điểm/ngày.
 * Trần điểm hộp 300 / tháng; chuỗi, hạng, dư công giữ như v2. HR đổi dải điểm ở SCR-029 (BOX_BAND kiểm khi lưu).
 */
export const RULES_V3: RewardConfig = {
  ...DEFAULT_RULES,
  boxTiers: [
    { tier: "COMMON", min: 5, max: 10, weight: 7000 },
    { tier: "GOOD", min: 11, max: 20, weight: 2400 },
    { tier: "RARE", min: 21, max: 40, weight: 550 },
    { tier: "JACKPOT", min: 50, max: 100, weight: 50 },
  ],
  monthlyBoxCap: 300,
}

/**
 * Dải điểm hộp quà HR được chọn khi lưu phiên bản mới (PO 18/11/2026). Chỉ kiểm lúc lưu — phiên bản cũ (v1, v2: hộp 2–4 điểm)
 * vẫn đọc được để tính lại ngày cũ (ADR-009).
 */
export const BOX_BAND = {
  /** Điểm thấp nhất của mọi loại hộp */
  floor: 5,
  /** Hộp thấp nhất phải bắt đầu ở +5 … +10 */
  lowestMinCeil: 10,
  /** Trúng số (Jackpot): 50 → 100 điểm, tỉ lệ ≤ 1% */
  jackpotMin: 50,
  jackpotMaxWeight: 100,
} as const

/** Kiểm dải điểm hộp khi HR lưu (ngoài giới hạn cứng `checkRules`). `null` = hợp lệ. */
export function checkBoxBand(c: Pick<RewardConfig, "boxTiers">): string | null {
  const B = BOX_BAND
  if (c.boxTiers.some((t) => t.min < B.floor)) return `Điểm thấp nhất của mỗi loại hộp phải từ +${B.floor} trở lên`
  const lowest = Math.min(...c.boxTiers.map((t) => t.min))
  if (lowest > B.lowestMinCeil) return `Hộp thấp nhất phải bắt đầu từ +${B.floor} đến +${B.lowestMinCeil}`
  const jackpot = c.boxTiers.find((t) => t.tier === "JACKPOT")
  if (!jackpot) return "Cần có hộp Trúng số (Jackpot)"
  if (jackpot.min < B.jackpotMin) return `Hộp Trúng số phải từ +${B.jackpotMin} trở lên`
  if (jackpot.weight > B.jackpotMaxWeight) return `Tỉ lệ Trúng số tối đa ${B.jackpotMaxWeight / 100}% (tỉ lệ hiếm)`
  return null
}

/** Kỳ vọng điểm hộp mỗi ngày đúng giờ = Σ xác suất × trung bình khoảng (A.5: ≈ 4,5). */
export function expectedBoxPoints(c: Pick<RewardConfig, "boxTiers">): number {
  return c.boxTiers.reduce((s, t) => s + (t.weight / WEIGHT_TOTAL) * ((t.min + t.max) / 2), 0)
}

/** Tổng điểm chuỗi trong một chu kỳ = thưởng mốc + điểm mỗi ngày từ ngày bắt đầu (v1: 650; v2: 500 + 18 × 10 = 680). */
export function cycleTotal(c: Pick<RewardConfig, "streakMilestones" | "streakCycle" | "streakStartDays" | "streakDailyPoints">): number {
  const bonus = c.streakMilestones.filter((m) => m.days <= c.streakCycle).reduce((s, m) => s + m.points, 0)
  return bonus + c.streakDailyPoints * Math.max(0, c.streakCycle - c.streakStartDays + 1)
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
  if (c.streakStartDays > c.streakCycle) return "Ngày bắt đầu chuỗi phải nằm trong một chu kỳ"
  if (c.streakDailyPoints > H.streakDailyPoints) return over(`điểm chuỗi mỗi ngày ≤ ${H.streakDailyPoints}`, c.streakDailyPoints)
  if (cycleTotal(c) > H.cycleTotal) return over(`tổng mốc một chu kỳ ≤ ${H.cycleTotal}`, cycleTotal(c))

  const maxTier = Math.max(c.tiers.DIAMOND.points, c.tiers.GOLD.points, c.tiers.SILVER.points)
  if (maxTier > H.tierPoints) return over(`hạng tháng ≤ ${H.tierPoints}`, maxTier)
  const { DIAMOND, GOLD, SILVER } = c.tiers
  if (!(DIAMOND.minRate >= GOLD.minRate && GOLD.minRate >= SILVER.minRate)) return "Ngưỡng hạng phải giảm dần: Kim cương ≥ Vàng ≥ Bạc"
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
