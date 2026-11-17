/**
 * FR-017, FR-018 — hạng chuyên cần (BR-015, PROPOSAL Phụ lục A.7). Hàm thuần `engine/tier.ts`.
 */
import { describe, expect, it } from "vitest"
import type { DayStatus, DaySuffix } from "@/features/attendance/engine/compute-day"
import { DEFAULT_RULES, RULES_V1 } from "@/features/rewards/engine/rules"
import { decideTier, FIRST_MONTH, previewTier, tierStats, type TierDay } from "@/features/rewards/engine/tier"

const SYMBOL: Partial<Record<DayStatus, string>> = { ON_TIME: "X", FULL: "X", LATE: "M", HALF: "½", SHORT: "V", ABSENT: "V", MISSING_OUT: "V", LEAVE: "P", TRIP: "CT" }
const day = (status: DayStatus, suffixes: DaySuffix[] = [], workday = true): TierDay => ({
  date: "2026-12-01", workday, status, symbol: SYMBOL[status] ?? "", suffixes, onTime: status === "ON_TIME",
})
const many = (n: number, status: DayStatus, suffixes: DaySuffix[] = []) => Array.from({ length: n }, () => day(status, suffixes))
const DEC = "2026-12-01"

describe("FR-017 hạng tạm tính (AC-061, AC-062) — quy tắc v1", () => {
  it("AC-061 tháng 21 ngày phải đi làm, đến nay 10/10 Đúng giờ → 💎 Kim cương (tạm tính)", () => {
    const p = previewTier(tierStats([...many(10, "ON_TIME"), ...many(11, "UPCOMING")]), DEC, RULES_V1)
    expect(p).toMatchObject({ tier: "DIAMOND", projectedDays: 21, enoughDays: true, next: null, keepNeed: 11 })
  })

  it("AC-062 9/10 Đúng giờ → 🥈 Bạc (tạm tính), còn 11 ngày Đúng giờ để đạt 🥇 Vàng (20/21)", () => {
    const p = previewTier(tierStats([...many(9, "ON_TIME"), day("LATE"), ...many(11, "UPCOMING")]), DEC, RULES_V1)
    expect(p.tier).toBe("SILVER")
    expect(p.next).toEqual({ tier: "GOLD", need: 11 })
  })

  it("đầu tháng chưa có ngày nào → chưa có hạng, mục tiêu là Kim cương", () => {
    const p = previewTier(tierStats([day("NOT_CHECKED_IN"), ...many(20, "UPCOMING")]), DEC, RULES_V1)
    expect(p).toMatchObject({ tier: "NONE", next: { tier: "DIAMOND", need: 21 } })
  })

  it("có ngày vắng → không xét hạng, không có mục tiêu", () => {
    const p = previewTier(tierStats([...many(5, "ON_TIME"), day("ABSENT"), ...many(15, "UPCOMING")]), DEC, RULES_V1)
    expect(p).toMatchObject({ tier: "NONE", next: null })
  })

  it("dự kiến cả tháng < ngưỡng ngày → không xét hạng", () => {
    const p = previewTier(tierStats([...many(3, "ON_TIME"), ...many(4, "UPCOMING")]), DEC, RULES_V1)
    expect(p).toMatchObject({ tier: "NONE", enoughDays: false, minDays: 10, next: null })
  })

  it("hôm nay đang làm (chưa chấm ra) chưa tính vào tỉ lệ, tính vào ngày còn lại", () => {
    const s = tierStats([...many(4, "ON_TIME"), day("IN_PROGRESS")])
    expect(s).toMatchObject({ requiredDays: 4, onTimeDays: 4, remainingDays: 1 })
  })
})

describe("FR-018 hạng chốt (AC-064 → AC-066, BR-015) — quy tắc v1", () => {
  it("AC-064 tháng 11/2026: 9 ngày phải đi làm, 9/9 Đúng giờ, không bù công → Kim cương +200 (ngưỡng tháng đầu ≥ 8)", () => {
    expect(decideTier(tierStats(many(9, "ON_TIME")), FIRST_MONTH, RULES_V1)).toEqual({ tier: "DIAMOND", points: 200, reason: "OK" })
    // Cùng số liệu ở tháng khác (ngưỡng 10) → không xét
    expect(decideTier(tierStats(many(9, "ON_TIME")), DEC, RULES_V1)).toMatchObject({ tier: "NONE", reason: "NOT_ENOUGH_DAYS" })
  })

  it("AC-065 tháng 11: 7 ngày phải đi làm → không xét hạng, 0 điểm", () => {
    expect(decideTier(tierStats(many(7, "ON_TIME")), FIRST_MONTH, RULES_V1)).toEqual({ tier: "NONE", points: 0, reason: "NOT_ENOUGH_DAYS" })
  })

  it("AC-066 21 ngày, 20 Đúng giờ, 1 bù công, không vắng → Vàng +120", () => {
    const s = tierStats([...many(20, "ON_TIME"), day("FULL", ["BC"])])
    expect(s).toMatchObject({ requiredDays: 21, onTimeDays: 20, corrections: 1, absences: 0 })
    expect(decideTier(s, DEC, RULES_V1)).toEqual({ tier: "GOLD", points: 120, reason: "OK" })
  })

  it("BR-015 biên: 100% nhưng có 1 bù công → không Kim cương; 2 bù công → không Vàng", () => {
    // 100% Đúng giờ không thể có ngày bù công (ngày bù công không Đúng giờ) — kiểm điều kiện bù công độc lập
    expect(decideTier({ requiredDays: 20, onTimeDays: 20, corrections: 1, absences: 0, remainingDays: 0 }, DEC, RULES_V1).tier).toBe("GOLD")
    expect(decideTier({ requiredDays: 40, onTimeDays: 38, corrections: 2, absences: 0, remainingDays: 0 }, DEC, RULES_V1).tier).toBe("SILVER")
  })

  it("BR-015 biên tỉ lệ: 19/20 = 95% → Vàng; 17/20 = 85% → Bạc; 16/20 = 80% → không hạng", () => {
    const at = (on: number) => decideTier(tierStats([...many(on, "ON_TIME"), ...many(20 - on, "LATE")]), DEC, RULES_V1)
    expect(at(19).tier).toBe("GOLD")
    expect(at(17).tier).toBe("SILVER")
    expect(at(16)).toMatchObject({ tier: "NONE", reason: "BELOW" })
  })

  it("Bạc cần không vắng: 18/20 có 1 ngày vắng → không hạng; thiếu chấm ra cũng là V", () => {
    expect(decideTier(tierStats([...many(18, "ON_TIME"), day("LATE"), day("ABSENT")]), DEC, RULES_V1)).toMatchObject({ tier: "NONE", reason: "ABSENT" })
    expect(decideTier(tierStats([...many(19, "ON_TIME"), day("MISSING_OUT")]), DEC, RULES_V1).reason).toBe("ABSENT")
  })

  it("phép / công tác / lễ / cuối tuần không tính vào ngày phải đi làm", () => {
    const s = tierStats([...many(10, "ON_TIME"), day("LEAVE"), day("TRIP"), day("LEAVE_HALF"), day("HOLIDAY", [], false), day("DAY_OFF", [], false)])
    expect(s).toMatchObject({ requiredDays: 10, onTimeDays: 10 })
    expect(decideTier(s, DEC, RULES_V1).tier).toBe("DIAMOND")
  })
})

describe("Chuyên cần tháng v2 (PO 17/11): chỉ xét % đúng giờ — 💎 ≥ 90%, 🥇 ≥ 80%, 🥈 ≥ 70%", () => {
  const at = (on: number, of = 20, miss: DayStatus = "LATE") => decideTier(tierStats([...many(on, "ON_TIME"), ...many(of - on, miss)]), DEC, DEFAULT_RULES)

  it("biên tỉ lệ 20 ngày: 18 → 💎, 17 → 🥇, 16 → 🥇, 14 → 🥈, 13 → không hạng", () => {
    expect([18, 17, 16, 15, 14].map((n) => at(n).tier)).toEqual(["DIAMOND", "GOLD", "GOLD", "SILVER", "SILVER"])
    expect(at(13)).toMatchObject({ tier: "NONE", reason: "BELOW" })
    expect(at(18).points).toBe(200)
  })

  it("ngày vắng / thiếu chấm ra chỉ là ngày không đúng giờ — không còn mất hạng cả tháng", () => {
    expect(at(18, 20, "ABSENT").tier).toBe("DIAMOND")
    expect(at(16, 20, "MISSING_OUT").tier).toBe("GOLD")
  })

  it("không giới hạn bù công: 18/20 kèm 2 ngày bù công vẫn 💎", () => {
    expect(decideTier({ requiredDays: 20, onTimeDays: 18, corrections: 2, absences: 0, remainingDays: 0 }, DEC, DEFAULT_RULES).tier).toBe("DIAMOND")
  })

  it("tạm tính 21 ngày: 10/10 → 💎, cần thêm 9 trong 11 ngày còn lại (được lỡ 2); có ngày vắng vẫn có mục tiêu", () => {
    const p = previewTier(tierStats([...many(10, "ON_TIME"), ...many(11, "UPCOMING")]), DEC, DEFAULT_RULES)
    expect(p).toMatchObject({ tier: "DIAMOND", projectedDays: 21, next: null, keepNeed: 9 })
    const q = previewTier(tierStats([...many(5, "ON_TIME"), day("ABSENT"), ...many(15, "UPCOMING")]), DEC, DEFAULT_RULES)
    expect(q).toMatchObject({ tier: "GOLD", next: { tier: "DIAMOND", need: 14 } })
  })

  it("PROPOSAL A.14 — ngày sự cố (·SC) không tính vào ngày phải đi làm (không mất hạng vì lỗi hệ thống)", () => {
    const s = tierStats([...many(10, "ON_TIME"), day("FULL", ["SC"]), day("FULL", ["SC"])])
    expect(s).toMatchObject({ requiredDays: 10, onTimeDays: 10 })
    expect(decideTier(s, DEC, RULES_V1).tier).toBe("DIAMOND")
  })
})
