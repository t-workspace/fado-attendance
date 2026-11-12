import { describe, expect, it } from "vitest"
import { auditActionLabel, auditChange } from "@/features/identity/audit-labels"
import { localDate, localTime, startOfLocalDay } from "@/lib/time"

const TZ = "Asia/Ho_Chi_Minh"

describe("lib/time — ngày giờ theo giờ VN (BR-031)", () => {
  it("00:00 ngày 13/11 giờ VN = 17:00 ngày 12/11 UTC", () => {
    expect(startOfLocalDay("2026-11-13", TZ)?.toISOString()).toBe("2026-11-12T17:00:00.000Z")
    expect(startOfLocalDay("13/11/2026", TZ)).toBeNull()
  })

  it("ngày công theo giờ VN, không theo UTC: 23:30 UTC 12/11 là ngày 13/11", () => {
    const at = new Date("2026-11-12T23:30:00Z")
    expect(localDate(at, TZ)).toBe("2026-11-13")
    expect(localTime(at, TZ)).toBe("06:30")
  })
})

describe("FR-004 hiển thị nhật ký (SCR-020)", () => {
  it("AC-007 dòng duyệt thiết bị hiện \"Chờ duyệt → Đang dùng\"", () => {
    expect(auditActionLabel("device.approve")).toEqual({ label: "Duyệt thiết bị", denied: false })
    expect(auditChange({ status: "PENDING" }, { status: "ACTIVE" }, String)).toBe("Chờ duyệt → Đang dùng")
  })

  it("lần thử bị BR-001 chặn được đánh dấu", () => {
    expect(auditActionLabel("device.approve.denied")).toEqual({ label: "Duyệt thiết bị", denied: true })
  })

  it("đổi vai trò hiện vai trò cũ → mới", () => {
    expect(auditChange({ roles: [] }, { roles: ["HR", "ADMIN"] }, String)).toBe("Chỉ Nhân viên → HR, Admin hệ thống")
  })
})
