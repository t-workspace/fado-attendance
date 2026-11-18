/**
 * FR-016 — chuỗi đúng giờ (BR-013) và mốc thưởng (BR-014). Hàm thuần: chuỗi **luôn tính lại từ dữ liệu ngày công**
 * (`computeDay` của MOD-02), không lưu cứng — đơn được duyệt sau đó thì chuỗi tự nối lại (AC-057).
 */
import type { DayResult } from "@/features/attendance/engine/compute-day"
import type { RewardConfig } from "./rules"

/** Phần quy tắc điểm dùng cho chuỗi. */
export type StreakConfig = Pick<RewardConfig, "streakMilestones" | "streakCycle" | "streakStartDays" | "streakDailyPoints">

/**
 * Tác động của một ngày lên chuỗi:
 * PLUS +1 · HOLD giữ nguyên · QUOTA_HOLD giữ nhờ bù công (tối đa 2 lần/tháng, lần 3 → đứt) ·
 * BREAK đứt về 0 · PENDING chưa xong (hôm nay đang làm / chưa chấm) — không cộng, không đứt.
 */
export type StreakEffect = "PLUS" | "HOLD" | "QUOTA_HOLD" | "BREAK" | "PENDING"

/** Kết quả sau khi áp hạn mức bù công và đóng băng: thêm FREEZE (đứt nhưng được giữ nhờ ❄️). */
type AppliedEffect = StreakEffect | "FREEZE"

export type StreakDayInput = Pick<DayResult, "date" | "workday" | "status" | "credit" | "suffixes"> & { wfh?: boolean }

/** Số lần bù công được giữ chuỗi mỗi tháng (BR-013). */
export const QUOTA_HOLDS_PER_MONTH = 2

/**
 * BR-013 sửa 18/11/2026 (PO — giảm cảm giác bị phạt): mỗi tháng **1 lần ❄️ đóng băng** — ngày đầu tiên trong tháng làm đứt
 * chuỗi đang có (> 0) được tự giữ chuỗi (không cộng, không điểm). Áp dụng cho ngày từ 19/11/2026 (không tính lại chuỗi cũ).
 */
export const FREEZES_PER_MONTH = 1
export const FREEZE_FROM = "2026-11-19"

export function streakEffect(d: StreakDayInput): StreakEffect {
  if (!d.workday) return "HOLD" // Thứ 7, Chủ nhật, lễ, nghỉ bù
  switch (d.status) {
    case "OFFDAY_SHIFT":
    case "OFFDAY_OT":
      return "HOLD" // ngày nghỉ (BR-038) — luôn giữ, đã chặn bởi !workday ở trên
    case "ON_TIME":
      // Ngày WFH (BR-033): đúng giờ ở nhà không xác minh được → giữ chuỗi, không cộng
      return d.wfh ? "HOLD" : "PLUS"
    case "LEAVE":
    case "TRIP":
    case "WFH": // BR-033 sửa 16/11 — WFH cả ngày đã duyệt: không chấm, giữ chuỗi
    case "HOLIDAY":
    case "DAY_OFF":
      return "HOLD"
    case "WFH_HALF":
      // WFH một buổi, buổi kia làm ở văn phòng ≥ 4 tiếng → giữ (như nghỉ nửa ngày)
      return d.credit === 1 ? "HOLD" : "BREAK"
    case "LEAVE_HALF":
      // Nghỉ nửa ngày được duyệt, nửa còn lại làm ≥ 4 tiếng → giữ (A.4, A-37)
      return d.credit === 0.5 ? "HOLD" : "BREAK"
    case "FULL":
      // Đủ công nhưng qua sự cố (giữ, không tính hạn mức) hoặc bù công (giữ có hạn mức)
      return d.suffixes.includes("SC") ? "HOLD" : "QUOTA_HOLD"
    case "IN_PROGRESS":
    case "NOT_CHECKED_IN":
    case "UPCOMING":
      return "PENDING"
    default:
      // Đi muộn, nửa ngày, thiếu công, thiếu chấm ra, vắng, cần HR kiểm tra
      return "BREAK"
  }
}

/** Thưởng mốc của mức `level` (5/10/15/20, sau 20 lặp chu kỳ: 25 → như 5 …); 0 nếu không phải mốc. */
export function bonusPoints(level: number, c: Pick<StreakConfig, "streakMilestones" | "streakCycle">): number {
  if (level < 1) return 0
  const inCycle = ((level - 1) % c.streakCycle) + 1
  return c.streakMilestones.find((m) => m.days === inCycle)?.points ?? 0
}

/** Chuỗi đã "bắt đầu" (🔥 hiện sau tên, mỗi ngày được cộng điểm) — v2: từ ngày đúng giờ liên tiếp thứ 3. */
export const streakStarted = (level: number, c: Pick<StreakConfig, "streakStartDays">) => level >= c.streakStartDays

/**
 * BR-014 — điểm của ngày thứ `level` trong chuỗi = điểm mỗi ngày (khi chuỗi đã bắt đầu) + thưởng mốc; `null` khi bằng 0.
 * v1 (`streakDailyPoints` = 0): chỉ ngày mốc có điểm.
 */
export function milestonePoints(level: number, c: StreakConfig): number | null {
  if (level < 1) return null
  const daily = streakStarted(level, c) ? c.streakDailyPoints : 0
  const total = daily + bonusPoints(level, c)
  return total > 0 ? total : null
}

/** Mốc thưởng kế tiếp sau mức `level` (chỉ thưởng mốc — không tính điểm mỗi ngày). */
export function nextMilestone(level: number, c: Pick<StreakConfig, "streakMilestones" | "streakCycle">) {
  for (let l = level + 1; l <= level + c.streakCycle; l++) {
    const points = bonusPoints(l, c)
    if (points > 0) return { level: l, points, remaining: l - level }
  }
  return null
}

export type StreakMark = "on" | "hold" | "freeze" | "break" | "pending"

export type StreakResult = {
  /** 🔥 số ngày hiện tại */
  current: number
  /** Ngày bắt đầu của chuỗi hiện tại (sau lần đứt gần nhất) — mốc đã trả của chuỗi = giao dịch STREAK có work_date ≥ ngày này */
  startDate: string | null
  /** Các mức mốc chuỗi hiện tại đã chạm, kèm ngày chạm */
  reached: { level: number; date: string; points: number }[]
  /** Tác động từng ngày (cho dải T2–T7) */
  marks: Map<string, StreakMark>
  /** Số ngày chuỗi sau mỗi ngày cộng / giữ chuỗi (dải T2–T7 hiện 🔥 kèm số — PO 17/11) */
  runs: Map<string, number>
  /** Hôm nay làm đứt chuỗi (để biên nhận dùng giọng an ủi) */
  brokeToday: boolean
  /** Ngày được ❄️ đóng băng giữ chuỗi (mỗi tháng tối đa `FREEZES_PER_MONTH`) */
  frozen: Set<string>
}

const MARK: Record<AppliedEffect, StreakMark> = {
  PLUS: "on", HOLD: "hold", QUOTA_HOLD: "hold", FREEZE: "freeze", BREAK: "break", PENDING: "pending",
}

/**
 * Duyệt các ngày theo thứ tự thời gian (từ ngày bắt đầu dùng app tới hôm nay). `c` là quy tắc theo **ngày đạt** (ADR-009:
 * đổi quy tắc không áp dụng ngược — ngày trước 18/11/2026 tính theo v1 dù chuỗi kéo dài sang v2).
 */
export function computeStreak(days: StreakDayInput[], c: StreakConfig | ((date: string) => StreakConfig)): StreakResult {
  const configFor = typeof c === "function" ? c : () => c
  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const quota = new Map<string, number>()
  const freezes = new Map<string, number>()
  const frozen = new Set<string>()
  const marks = new Map<string, StreakMark>()
  const runs = new Map<string, number>()
  let current = 0
  let startDate: string | null = sorted[0]?.date ?? null
  let reached: StreakResult["reached"] = []
  let brokeToday = false

  for (const d of sorted) {
    let effect: AppliedEffect = streakEffect(d)
    const month = d.date.slice(0, 7)
    if (effect === "QUOTA_HOLD") {
      const used = quota.get(month) ?? 0
      quota.set(month, used + 1)
      if (used >= QUOTA_HOLDS_PER_MONTH) effect = "BREAK" // lần thứ 3 trong tháng (AC-058)
    }
    // ❄️ đóng băng: lần đứt đầu tiên của tháng (khi đang có chuỗi) được giữ — BR-013 sửa 18/11/2026
    if (effect === "BREAK" && current > 0 && d.date >= FREEZE_FROM && (freezes.get(month) ?? 0) < FREEZES_PER_MONTH) {
      freezes.set(month, (freezes.get(month) ?? 0) + 1)
      frozen.add(d.date)
      effect = "FREEZE"
    }
    marks.set(d.date, MARK[effect])
    brokeToday = false
    if (effect === "PLUS") {
      current += 1
      const points = milestonePoints(current, configFor(d.date))
      if (points !== null) reached.push({ level: current, date: d.date, points })
    } else if (effect === "BREAK") {
      brokeToday = current > 0
      current = 0
      reached = []
      startDate = null
    }
    if (startDate === null && effect !== "BREAK") startDate = d.date
    if (effect === "PLUS" || effect === "HOLD" || effect === "QUOTA_HOLD" || effect === "FREEZE") runs.set(d.date, current)
  }
  return { current, startDate, reached, marks, runs, brokeToday, frozen }
}

/** BR-014 — mốc chưa trả của chuỗi hiện tại: mức đã chạm mà chưa có giao dịch STREAK cùng mức trong chuỗi (AC-060). */
export function unpaidMilestones(s: Pick<StreakResult, "reached">, paidLevels: Iterable<number>) {
  const paid = new Set(paidLevels)
  return s.reached.filter((r) => !paid.has(r.level))
}
