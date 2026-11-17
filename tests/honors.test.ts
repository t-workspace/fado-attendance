/**
 * FR-051 / BR-037 — Vinh danh tháng (SCR-026). Hàm thuần `engine/honors.ts`: chỉ Kim cương, ABC theo tên gọi, không hiện
 * người không đạt, người tự ẩn tên chỉ được đếm, số liệu tập thể.
 */
import { describe, expect, it } from "vitest"
import { buildHonorList, compareByGivenName, initialsOf, type HonorEntry } from "@/features/rewards/engine/honors"
import type { TierValue } from "@/features/rewards/engine/tier"

let n = 0
const entry = (fullName: string, tier: TierValue, extra: Partial<HonorEntry> = {}): HonorEntry => ({
  userId: `u${++n}`, fullName, unit: "Fado · Vận hành", tier, hidden: false, onTimeDays: 10, requiredDays: 10, ...extra,
})

describe("BR-037 vinh danh tháng không xếp hạng", () => {
  it("AC-135 chỉ liệt kê người đạt 💎 Kim cương — người Vàng / Bạc / chưa có hạng không bao giờ có tên", () => {
    const list = buildHonorList(
      [entry("Nguyễn Văn An", "DIAMOND"), entry("Trần Thị Bích", "GOLD"), entry("Lê Văn Cường", "SILVER"), entry("Phạm Dũng", "NONE")],
      null,
    )
    expect(list.honorees.map((h) => h.name)).toEqual(["Nguyễn Văn An"])
    expect(list.diamondCount).toBe(1)
  })

  it("AC-136 sắp theo tên gọi (từ cuối), bảng chữ cái tiếng Việt — D trước Đ; Anh / Ánh coi như trùng tên gọi → so họ tên", () => {
    const names = ["Lê Đức", "Trần Văn Dũng", "Vũ Anh", "Nguyễn Bình", "Phạm Ánh"]
    const list = buildHonorList(names.map((x) => entry(x, "DIAMOND")), null)
    expect(list.honorees.map((h) => h.name)).toEqual(["Phạm Ánh", "Vũ Anh", "Nguyễn Bình", "Trần Văn Dũng", "Lê Đức"])
    // Trùng tên gọi → so cả họ tên
    expect(compareByGivenName("Trần An", "Lê An")).toBeGreaterThan(0)
  })

  it("AC-137 người tự ẩn tên không hiện, chỉ đếm; người xem thấy mình đạt nhưng đang ẩn", () => {
    const me = entry("Nguyễn Minh Thuận", "DIAMOND", { hidden: true })
    const list = buildHonorList([entry("Hoàng Lan", "DIAMOND"), me, entry("Đỗ Hà", "DIAMOND", { hidden: true })], me.userId)
    expect(list.honorees.map((h) => h.name)).toEqual(["Hoàng Lan"])
    expect(list).toMatchObject({ hiddenCount: 2, diamondCount: 3, me: { diamond: true, hidden: true } })
  })

  it("đánh dấu chính mình trong danh sách; tỉ lệ đúng giờ là của cả công ty (không tách người)", () => {
    const me = entry("Ngô Thị Mai", "DIAMOND", { onTimeDays: 12, requiredDays: 12 })
    const list = buildHonorList([me, entry("Bùi Nam", "SILVER", { onTimeDays: 6, requiredDays: 8 })], me.userId)
    expect(list.honorees).toEqual([{ userId: me.userId, name: "Ngô Thị Mai", initials: "TM", unit: "Fado · Vận hành", isMe: true }])
    expect(list.companyOnTimeRate).toBeCloseTo(18 / 20)
    expect(buildHonorList([], null)).toMatchObject({ honorees: [], diamondCount: 0, companyOnTimeRate: null, me: null })
  })

  it("chữ viết tắt từ hai từ cuối", () => {
    expect(initialsOf("  Nguyễn Minh   Thuận ")).toBe("MT")
    expect(initialsOf("Ánh")).toBe("Á")
  })
})
