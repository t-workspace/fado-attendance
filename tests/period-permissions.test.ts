/** Hàm thuần — kỳ công 28 → 27 (BR-036) và bảng quyền theo vai trò (ADR-017). */
import { describe, expect, it } from "vitest"
import { isLocked, lockedThrough, periodBounds, periodOf, periodTitle } from "@/features/attendance/engine/timesheet"
import { can, permissionsOf } from "@/lib/permissions"
import type { AppRole } from "@/lib/rbac"

describe("BR-036 kỳ công 28 → 27", () => {
  it("kỳ tháng 12 = 28/11 → 27/12; tháng 3 bắt đầu 28/02; qua năm", () => {
    expect(periodBounds("2026-12")).toEqual({ from: "2026-11-28", to: "2026-12-27" })
    expect(periodBounds("2027-03")).toEqual({ from: "2027-02-28", to: "2027-03-27" })
    expect(periodBounds("2027-01")).toEqual({ from: "2026-12-28", to: "2027-01-27" })
    expect(periodBounds("2026-13")).toBeNull()
  })
  it("ngày ≤ 27 thuộc kỳ tháng đó; từ 28 thuộc kỳ tháng sau", () => {
    expect(periodOf("2026-11-27")).toBe("2026-11")
    expect(periodOf("2026-11-28")).toBe("2026-12")
    expect(periodOf("2026-12-31")).toBe("2027-01")
  })
  it("AC-133 khoá: ngày 27 kỳ còn mở; từ ngày 28 kỳ trước đã chốt", () => {
    expect(lockedThrough("2026-11-27")).toBe("2026-10-27")
    expect(lockedThrough("2026-11-28")).toBe("2026-11-27")
    expect(isLocked("2026-11-27", "2026-11-27")).toBe(false)
    expect(isLocked("2026-11-27", "2026-11-28")).toBe(true)
    expect(isLocked("2026-11-28", "2026-11-28")).toBe(false)
  })
  it("tiêu đề kỳ", () => expect(periodTitle("2026-12")).toBe("kỳ công tháng 12/2026 (28/11 → 27/12)"))
})

describe("ADR-017 quyền theo vai trò", () => {
  const user = (...roles: AppRole[]) => ({ roles: ["EMPLOYEE" as AppRole, ...roles] })
  it("Nhân viên thường không có quyền khu quản lý", () => expect(permissionsOf(user())).toEqual([]))
  it("BOD xem bảng công + báo cáo quà, không xem chi tiết ngày (selfie)", () => {
    expect(can(user("BOD"), "timesheet.view")).toBe(true)
    expect(can(user("BOD"), "rewards_report.view")).toBe(true)
    expect(can(user("BOD"), "timesheet.detail")).toBe(false)
  })
  it("Quản lý Solace quản lý danh mục + quầy; HR không còn quản lý danh mục", () => {
    expect(can(user("SOLACE_MANAGER"), "solace.catalog")).toBe(true)
    expect(can(user("SOLACE_MANAGER"), "solace.counter")).toBe(true)
    expect(can(user("HR"), "solace.catalog")).toBe(false)
  })
  it("chỉ MANAGER duyệt đơn; HR onboarding; Admin gán vai trò", () => {
    expect(can(user("HR"), "request.review")).toBe(false)
    expect(can(user("MANAGER"), "request.review")).toBe(true)
    expect(can(user("HR"), "employee.manage")).toBe(true)
    expect(can(user("ADMIN"), "user_roles.manage")).toBe(true)
    expect(can(user("HR"), "user_roles.manage")).toBe(false)
  })
})
