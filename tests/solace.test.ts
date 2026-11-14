/**
 * Unit test — Epic M10 đổi quà Solace: giá điểm (BR-029, AC-114), chặn tạo phiếu (AC-117, AC-118), ngân sách (BR-030, AC-120).
 */
import { describe, expect, it } from "vitest"
import { budgetStatus, DAILY_LIMIT, formatVnd, pointsFor, redeemable, redeemError, VOUCHER_MINUTES } from "@/features/solace/engine"

const item = { isAddon: false, availability: "AVAILABLE" as const, active: true }

describe("BR-029 — giá điểm, món đổi được", () => {
  it("AC-114 món 17.000 đ → 170 điểm; làm tròn lên bội số 10; món phụ thu / Tạm hết / đã ẩn không có nút đổi", () => {
    expect(pointsFor(17_000, 100)).toBe(170)
    expect(pointsFor(30_000, 100)).toBe(300)
    expect(pointsFor(12_500, 100)).toBe(130)
    expect(pointsFor(5_000, 100)).toBe(50)
    expect(redeemable(item)).toBe(true)
    expect(redeemable({ ...item, isAddon: true })).toBe(false)
    expect(redeemable({ ...item, availability: "OUT_OF_STOCK" })).toBe(false)
    expect(redeemable({ ...item, active: false })).toBe(false)
  })

  it("phiếu 15 phút, tối đa 2 món / ngày", () => {
    expect(VOUCHER_MINUTES).toBe(15)
    expect(DAILY_LIMIT).toBe(2)
  })

  it("AC-117 đã đổi 2 món → \"Tối đa 2 món mỗi ngày\"; AC-118 số dư 150 đổi món 200 → \"Chưa đủ điểm\"; Tạm hết → ITEM_UNAVAILABLE", () => {
    expect(redeemError({ item, points: 200, available: 300, usedToday: 2 })).toEqual({ code: "DAILY_REDEMPTION_LIMIT", message: "Tối đa 2 món mỗi ngày" })
    expect(redeemError({ item, points: 200, available: 150, usedToday: 0 })).toEqual({ code: "INSUFFICIENT_POINTS", message: "Chưa đủ điểm" })
    expect(redeemError({ item: { ...item, availability: "OUT_OF_STOCK" }, points: 100, available: 300, usedToday: 0 })?.code).toBe("ITEM_UNAVAILABLE")
    expect(redeemError({ item: { ...item, isAddon: true }, points: 20, available: 300, usedToday: 0 })?.code).toBe("ITEM_UNAVAILABLE")
    expect(redeemError({ item, points: 300, available: 300, usedToday: 1 })).toBeNull()
  })
})

describe("BR-030 — ngân sách tháng", () => {
  it("AC-120 ngân sách 5.000.000 đ, đã đổi 41.000 điểm → 4.100.000 đ (82%), cảnh báo; ≥ 100% vượt; chưa đặt → NONE", () => {
    expect(budgetStatus(41_000 * 100, 5_000_000)).toEqual({ pct: 82, level: "WARN" })
    expect(formatVnd(4_100_000)).toBe("4.100.000 đ")
    expect(budgetStatus(3_999_999, 5_000_000).level).toBe("OK")
    expect(budgetStatus(4_000_000, 5_000_000).level).toBe("WARN")
    expect(budgetStatus(5_000_000, 5_000_000).level).toBe("EXCEEDED")
    expect(budgetStatus(100, null)).toEqual({ pct: null, level: "NONE" })
  })
})
