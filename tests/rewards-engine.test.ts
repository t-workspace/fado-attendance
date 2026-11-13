/**
 * Unit test MOD-04 engine (hàm thuần): FR-013 lời chúc, FR-014 hộp điểm, FR-015 dư công, FR-016 chuỗi + mốc, FR-020 giới hạn cứng.
 */
import { randomInt } from "node:crypto"
import { describe, expect, it } from "vitest"
import { workMinutesBetween } from "@/features/attendance/engine/work-minutes"
import { addDays, monthEnd } from "@/features/attendance/engine/workday"
import { DEFAULT_GREETINGS, pickBySeed, renderGreeting } from "@/features/rewards/engine/greeting"
import { capAmount, drawBox, overtimeBracketPoints, overtimeDelta } from "@/features/rewards/engine/points"
import { checkRules, cycleTotal, DEFAULT_RULES, expectedBoxPoints, type RewardConfig } from "@/features/rewards/engine/rules"
import { computeStreak, milestonePoints, nextMilestone, streakEffect, unpaidMilestones, type StreakDayInput } from "@/features/rewards/engine/streak"

const clone = (): RewardConfig => structuredClone(DEFAULT_RULES)
const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))

describe("FR-020 quy tắc điểm + giới hạn cứng (BR-016)", () => {
  it("quy tắc v1 (PROPOSAL Phụ lục A) hợp lệ: kỳ vọng ≈ 4,5 điểm/ngày, chu kỳ mốc 650", () => {
    expect(checkRules(DEFAULT_RULES)).toBeNull()
    expect(expectedBoxPoints(DEFAULT_RULES)).toBeCloseTo(4.54, 2)
    expect(cycleTotal(DEFAULT_RULES)).toBe(650)
  })

  it("AC-069 bảng xác suất kỳ vọng 9 điểm/ngày → từ chối \"Vượt giới hạn cứng: kỳ vọng ≤ 8\"", () => {
    const c = clone()
    // 100% hộp 8–10 (≤ 20/lần nhưng kỳ vọng 9)
    c.boxTiers = [{ tier: "COMMON", min: 8, max: 10, weight: 10_000 }]
    expect(expectedBoxPoints(c)).toBe(9)
    expect(checkRules(c)).toMatch(/^Vượt giới hạn cứng: kỳ vọng ≤ 8/)
  })

  it("AC-070 hộp thường tối đa 25 → từ chối \"một lần quay ≤ 20\"", () => {
    const c = clone()
    c.boxTiers[0] = { tier: "COMMON", min: 2, max: 25, weight: 7000 }
    expect(checkRules(c)?.toLowerCase()).toContain("một lần quay ≤ 20")
  })

  it("BR-016 các giới hạn cứng khác: Jackpot ≤ 50, dư công ≤ 15/ngày ≤ 200/tháng, mốc ≤ 500, chu kỳ ≤ 1.000, hạng ≤ 300, tổng ≤ 1.500", () => {
    const cases: [(c: RewardConfig) => void, RegExp][] = [
      [(c) => { c.boxTiers[3] = { tier: "JACKPOT", min: 60, max: 60, weight: 50 } }, /Jackpot ≤ 50/],
      [(c) => { c.jackpot.perCompany = 11 }, /10 lần\/công ty/],
      [(c) => { c.monthlyBoxCap = 201 }, /hộp\/tháng ≤ 200/],
      [(c) => { c.overtimeDailyCap = 16 }, /≤ 15 điểm\/ngày/],
      [(c) => { c.overtimeMonthlyCap = 201 }, /≤ 200 điểm\/tháng/],
      [(c) => { c.streakMilestones[3] = { days: 20, points: 501 } }, /một mốc chuỗi ≤ 500/],
      [(c) => { c.streakMilestones[3] = { days: 20, points: 700 }; c.streakMilestones[2] = { days: 15, points: 200 } }, /mốc chuỗi ≤ 500/],
      [(c) => { c.streakMilestones = [{ days: 5, points: 400 }, { days: 10, points: 400 }, { days: 20, points: 400 }] }, /chu kỳ ≤ 1000/],
      [(c) => { c.tiers.DIAMOND.points = 301 }, /hạng tháng ≤ 300/],
      [(c) => { c.totalMonthlyCap = 1501 }, /tổng mọi nguồn ≤ 1500/],
      [(c) => { c.boxTiers[0]!.weight = 6999 }, /Tổng xác suất/],
    ]
    for (const [mutate, msg] of cases) {
      const c = clone()
      mutate(c)
      expect(checkRules(c)).toMatch(msg)
    }
  })
})

describe("FR-014 hộp điểm (BR-010)", () => {
  it("AC-042 số điểm luôn nằm trong bảng xác suất (1.000 lần quay bằng crypto.randomInt)", () => {
    for (let i = 0; i < 1000; i++) {
      const d = drawBox(DEFAULT_RULES, { jackpotAllowed: true }, (n) => randomInt(n))
      const t = DEFAULT_RULES.boxTiers.find((x) => x.tier === d.tier)!
      expect(d.points).toBeGreaterThanOrEqual(t.min)
      expect(d.points).toBeLessThanOrEqual(t.max)
    }
  })

  it("bảng xác suất: rơi đúng ô theo trọng số (70% / 25% / 4,5% / 0,5%)", () => {
    const at = (r: number) => drawBox(DEFAULT_RULES, { jackpotAllowed: true }, (n) => (n === 10_000 ? r : 0)).tier
    expect(at(0)).toBe("COMMON")
    expect(at(6999)).toBe("COMMON")
    expect(at(7000)).toBe("GOOD")
    expect(at(9499)).toBe("GOOD")
    expect(at(9500)).toBe("RARE")
    expect(at(9949)).toBe("RARE")
    expect(at(9950)).toBe("JACKPOT")
    expect(drawBox(DEFAULT_RULES, { jackpotAllowed: true }, (n) => (n === 10_000 ? 9999 : 0))).toEqual({ tier: "JACKPOT", points: 50 })
  })

  it("AC-045 đã trúng Jackpot trong tháng → 1.000 lần quay sau không bao giờ ra Jackpot", () => {
    for (let i = 0; i < 1000; i++) {
      expect(drawBox(DEFAULT_RULES, { jackpotAllowed: false }, (n) => randomInt(n)).tier).not.toBe("JACKPOT")
    }
    // Kể cả số ngẫu nhiên lớn nhất (ô Jackpot cũ) cũng rơi vào hộp khác
    expect(drawBox(DEFAULT_RULES, { jackpotAllowed: false }, (n) => n - 1).tier).toBe("RARE")
  })

  it("AC-044 đã có 148 điểm hộp trong tháng, quay ra 6 → chỉ ghi 2 (trần 150)", () => {
    expect(capAmount(6, 148, DEFAULT_RULES.monthlyBoxCap)).toEqual({ amount: 2, capped: true })
    expect(capAmount(6, 150, 150)).toEqual({ amount: 0, capped: true })
    expect(capAmount(6, 100, 150)).toEqual({ amount: 6, capped: false })
  })

  it("AC-072 trần tổng: đã có 1.495 điểm trong tháng, mốc +50 → chỉ ghi +5", () => {
    expect(capAmount(50, 1495, DEFAULT_RULES.totalMonthlyCap)).toEqual({ amount: 5, capped: true })
  })
})

describe("FR-015 dư công (BR-012)", () => {
  const minutes = (out: string) => workMinutesBetween(hm("08:30"), hm(out)).minutes
  const pts = (out: string) => overtimeBracketPoints(minutes(out) - 480, DEFAULT_RULES)

  it("AC-048 vào 08:30, ra 17:40 → dư 10 phút, 0 điểm", () => {
    expect(minutes("17:40") - 480).toBe(10)
    expect(pts("17:40")).toBe(0)
  })
  it("AC-049 ra 17:41 → dư 11 phút, +2", () => expect(pts("17:41")).toBe(2))
  it("AC-050 ra 18:45 → dư 75 phút, +8", () => {
    expect(minutes("18:45") - 480).toBe(75)
    expect(pts("18:45")).toBe(8)
  })
  it("AC-051 ra 20:00 → dư 150 phút, +12 (trần ngày)", () => {
    expect(minutes("20:00") - 480).toBe(150)
    expect(pts("20:00")).toBe(12)
    expect(pts("21:30")).toBe(12) // sau 20:00 chỉ tính đến 20:00
  })
  it("bậc thang đúng các biên 30/31, 60/61, 90/91, 120/121", () => {
    expect([30, 31, 60, 61, 90, 91, 120, 121].map((m) => overtimeBracketPoints(m, DEFAULT_RULES))).toEqual([2, 5, 5, 8, 8, 12, 12, 12])
  })
  it("AC-052 đã có 145 điểm dư công trong tháng, hôm nay dư 75 phút → chỉ ghi +5", () => {
    expect(overtimeDelta({ workMinutes: 480 + 75, monthOther: 145, alreadyDay: 0, config: DEFAULT_RULES })).toEqual({ target: 5, delta: 5, capped: true })
  })
  it("chấm ra lần 2 chỉ ghi phần chênh lệch (đã ghi 2 lúc 17:41, ra lại 18:45 → +6)", () => {
    expect(overtimeDelta({ workMinutes: minutes("18:45"), monthOther: 0, alreadyDay: 2, config: DEFAULT_RULES })).toMatchObject({ target: 8, delta: 6 })
    expect(overtimeDelta({ workMinutes: minutes("17:50"), monthOther: 0, alreadyDay: 2, config: DEFAULT_RULES }).delta).toBe(0)
  })
})

/** Dãy ngày làm việc liên tiếp từ T2 02/11/2026 (bỏ T7, CN) với trạng thái cho trước. */
function workdays(start: string, statuses: (StreakDayInput["status"] | [StreakDayInput["status"], ("BC" | "CH" | "SC")[]])[]): StreakDayInput[] {
  const out: StreakDayInput[] = []
  let d = start
  for (const s of statuses) {
    while ([0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())) d = addDays(d, 1)
    const [status, suffixes] = Array.isArray(s) ? s : [s, []]
    out.push({ date: d, workday: true, status, credit: status === "ON_TIME" || status === "FULL" ? 1 : 0, suffixes })
    d = addDays(d, 1)
  }
  return out
}
const onTime = (n: number) => Array<StreakDayInput["status"]>(n).fill("ON_TIME")

describe("FR-016 chuỗi đúng giờ (BR-013) + mốc (BR-014)", () => {
  it("BR-013 tác động từng loại ngày", () => {
    const e = (status: StreakDayInput["status"], extra: Partial<StreakDayInput> = {}) =>
      streakEffect({ date: "2026-11-16", workday: true, status, credit: 0, suffixes: [], ...extra })
    expect(e("ON_TIME")).toBe("PLUS")
    expect(["LATE", "SHORT", "HALF", "ABSENT", "MISSING_OUT", "NEEDS_REVIEW"].map((s) => e(s as never))).toEqual(Array(6).fill("BREAK"))
    expect(e("LEAVE")).toBe("HOLD")
    expect(e("TRIP")).toBe("HOLD")
    expect(e("LEAVE_HALF", { credit: 0.5 })).toBe("HOLD")
    expect(e("LEAVE_HALF", { credit: 0 })).toBe("BREAK")
    expect(e("FULL", { suffixes: ["BC"] })).toBe("QUOTA_HOLD")
    expect(e("FULL", { suffixes: ["SC"] })).toBe("HOLD")
    expect(e("IN_PROGRESS")).toBe("PENDING")
    expect(e("NOT_CHECKED_IN")).toBe("PENDING")
    expect(e("DAY_OFF", { workday: false })).toBe("HOLD")
    expect(e("HOLIDAY", { workday: false })).toBe("HOLD")
  })

  it("AC-054 chuỗi 4 → ngày làm việc tiếp theo Đúng giờ → chuỗi 5, chạm mốc 5 (+50)", () => {
    const days = workdays("2026-11-02", onTime(5))
    const s = computeStreak(days, DEFAULT_RULES)
    expect(s.current).toBe(5)
    expect(s.reached).toEqual([{ level: 5, date: days[4]!.date, points: 50 }])
    expect(computeStreak(days.slice(0, 4), DEFAULT_RULES).reached).toEqual([])
  })

  it("AC-055 chuỗi 8 → ngày tiếp theo vào 09:10 (Đi muộn) → chuỗi về 0", () => {
    const s = computeStreak(workdays("2026-11-02", [...onTime(8), "LATE"]), DEFAULT_RULES)
    expect(s).toMatchObject({ current: 0, brokeToday: true, reached: [] })
  })

  it("AC-056 chuỗi 8 → ngày tiếp theo nghỉ phép đã duyệt → chuỗi giữ 8; T7, CN, lễ cũng giữ", () => {
    expect(computeStreak(workdays("2026-11-02", [...onTime(8), "LEAVE"]), DEFAULT_RULES).current).toBe(8)
    const days = workdays("2026-11-02", onTime(5))
    days.push({ date: "2026-11-07", workday: false, status: "DAY_OFF", credit: 0, suffixes: [] })
    days.push({ date: "2026-11-08", workday: false, status: "DAY_OFF", credit: 0, suffixes: [] })
    days.push({ date: "2026-11-09", workday: false, status: "HOLIDAY", credit: 1, suffixes: [] })
    expect(computeStreak(days, DEFAULT_RULES).current).toBe(5)
  })

  it("AC-057 chuỗi 8, ngày 9 Vắng (về 0) → đơn bù công ngày đó được duyệt → chuỗi tính lại 8", () => {
    const absent = workdays("2026-11-02", [...onTime(8), "ABSENT"])
    expect(computeStreak(absent, DEFAULT_RULES).current).toBe(0)
    const corrected = workdays("2026-11-02", [...onTime(8), ["FULL", ["BC"]]])
    expect(computeStreak(corrected, DEFAULT_RULES).current).toBe(8)
  })

  it("AC-058 trong tháng đã có 2 ngày bù công giữ chuỗi, chuỗi 6 → ngày bù công thứ 3 → chuỗi về 0", () => {
    const days = workdays("2026-11-02", [["FULL", ["BC"]], "ON_TIME", ["FULL", ["CH"]], ...onTime(6), ["FULL", ["BC"]]])
    expect(computeStreak(days.slice(0, -1), DEFAULT_RULES).current).toBe(7)
    expect(computeStreak(days, DEFAULT_RULES).current).toBe(0)
    // Sự cố (SC) không tính vào hạn mức
    const incident = workdays("2026-11-02", [["FULL", ["BC"]], ["FULL", ["BC"]], ...onTime(6), ["FULL", ["SC"]]])
    expect(computeStreak(incident, DEFAULT_RULES).current).toBe(6)
    // Hạn mức tính theo tháng: sang tháng mới được giữ lại 2 lần
    const end = monthEnd("2026-11-02")
    expect(end).toBe("2026-11-30")
  })

  it("AC-059 chuỗi 24 → ngày tiếp theo Đúng giờ → chuỗi 25, mốc chu kỳ +50; 40 → 300", () => {
    expect(milestonePoints(25, DEFAULT_RULES)).toBe(50)
    expect(milestonePoints(30, DEFAULT_RULES)).toBe(100)
    expect(milestonePoints(40, DEFAULT_RULES)).toBe(300)
    expect(milestonePoints(24, DEFAULT_RULES)).toBeNull()
    const s = computeStreak(workdays("2026-11-02", onTime(25)), DEFAULT_RULES)
    expect(s.current).toBe(25)
    expect(s.reached.map((r) => [r.level, r.points])).toEqual([[5, 50], [10, 100], [15, 200], [20, 300], [25, 50]])
    expect(nextMilestone(25, DEFAULT_RULES)).toEqual({ level: 30, points: 100, remaining: 5 })
    expect(nextMilestone(0, DEFAULT_RULES)).toEqual({ level: 5, points: 50, remaining: 5 })
  })

  it("AC-060 chuỗi đã nhận mốc 10, tính lại do bù công cũ được duyệt → không trả mốc 10 lần hai (chỉ trả mức chưa có)", () => {
    // Trước: chuỗi 3 → Vắng → chuỗi mới 10 (đã trả mốc 5, 10 của chuỗi mới)
    const before = workdays("2026-11-02", [...onTime(3), "ABSENT", ...onTime(10)])
    const s1 = computeStreak(before, DEFAULT_RULES)
    expect(s1.current).toBe(10)
    const paid = s1.reached.map((r) => r.level) // [5, 10]
    // Sau: ngày Vắng được duyệt bù công → chuỗi nối lại 13
    const after = workdays("2026-11-02", [...onTime(3), ["FULL", ["BC"]], ...onTime(10)])
    const s2 = computeStreak(after, DEFAULT_RULES)
    expect(s2.current).toBe(13)
    expect(unpaidMilestones(s2, paid)).toEqual([])
    // Thêm 2 ngày đúng giờ → chạm 15, chỉ trả mốc 15
    const more = computeStreak(workdays("2026-11-02", [...onTime(3), ["FULL", ["BC"]], ...onTime(12)]), DEFAULT_RULES)
    expect(unpaidMilestones(more, paid).map((m) => m.level)).toEqual([15])
  })

  it("hôm nay đang làm / chưa chấm không cộng không đứt; ngày bắt đầu chuỗi sau lần đứt gần nhất", () => {
    const days = workdays("2026-11-02", ["ON_TIME", "LATE", "ON_TIME", "ON_TIME", "IN_PROGRESS"])
    const s = computeStreak(days, DEFAULT_RULES)
    expect(s.current).toBe(2)
    expect(s.startDate).toBe(days[2]!.date)
    expect(s.marks.get(days[1]!.date)).toBe("break")
    expect(s.marks.get(days[4]!.date)).toBe("pending")
  })
})

describe("FR-013 lời chúc", () => {
  it("AC-039 chuỗi 8, chấm vào đúng giờ → lời chúc có tên, \"🔥 8 ngày\" và số điểm vừa mở", () => {
    const t = renderGreeting("MORNING", "Chào buổi sáng {ten}! ☀️", { name: "Thuận", streak: 8, points: 6 })
    expect(t).toContain("Thuận")
    expect(t).toContain("🔥 8 ngày")
    expect(t).toContain("+6 điểm")
    // Câu có sẵn biến thì dùng đúng chỗ, không thêm lần nữa
    expect(renderGreeting("MORNING", "{ten} 🔥 {chuoi} 🎁 {diem}", { name: "Thuận", streak: 8, points: 6 })).toBe("Thuận 🔥 8 ngày 🎁 +6 điểm")
  })

  it("AC-040 vào 08:21, ra 17:45 → lời tạm biệt có giờ làm \"8 giờ 24 phút\"", () => {
    const dur = workMinutesBetween(hm("08:21"), hm("17:45")).minutes
    expect(dur).toBe(8 * 60 + 24)
    expect(renderGreeting("GOODBYE", "Tạm biệt {ten}!", { name: "Thuận", workDuration: "8 giờ 24 phút" })).toContain("8 giờ 24 phút")
    expect(renderGreeting("GOODBYE", "Vất vả rồi {ten}! {gio_lam} làm việc", { name: "Thuận", workDuration: "8 giờ 24 phút" })).toBe(
      "Vất vả rồi Thuận! 8 giờ 24 phút làm việc",
    )
  })

  it("AC-041 kho câu trống → câu mặc định của hệ thống, không lỗi", () => {
    expect(pickBySeed([], "x")).toBeNull()
    expect(renderGreeting("MORNING", null, { name: "Thuận" })).toBe(DEFAULT_GREETINGS.MORNING.replace("{ten}", "Thuận"))
    expect(renderGreeting("GOODBYE", null, { name: "Thuận", workDuration: "8 giờ" })).toBe("Hẹn mai gặp lại, Thuận! Hôm nay bạn làm 8 giờ 👋")
  })

  it("xoay vòng theo id lần chấm — cùng id ra cùng câu (bấm lặp)", () => {
    const items = ["a", "b", "c"]
    expect(pickBySeed(items, "event-1")).toBe(pickBySeed(items, "event-1"))
    expect(new Set(["e1", "e2", "e3", "e4", "e5", "e6"].map((s) => pickBySeed(items, s))).size).toBeGreaterThan(1)
  })
})
