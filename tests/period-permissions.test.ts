/** Hàm thuần — kỳ công 28 → 27 (BR-036) và bộ quyền mặc định của vai trò (ADR-019, PO 18/11/2026). */
import { describe, expect, it } from "vitest"
import { isLocked, lockedThrough, periodBounds, periodOf, periodTitle } from "@/features/attendance/engine/timesheet"
import { can, DEFAULT_ROLE_PERMISSIONS, type Permission } from "@/lib/permissions"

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

describe("ADR-019 bộ quyền mặc định của vai trò", () => {
  const user = (...roles: string[]) => ({
    permissions: [...new Set(["EMPLOYEE", ...roles].flatMap((r) => DEFAULT_ROLE_PERMISSIONS[r] ?? []))] as Permission[],
  })
  it("Nhân viên thường không có quyền khu quản lý", () => expect(user().permissions).toEqual([]))
  it("BOD xem bảng công + báo cáo quà, không xem chi tiết ngày (selfie)", () => {
    expect(can(user("BOD"), "timesheet.view")).toBe(true)
    expect(can(user("BOD"), "rewards_report.view")).toBe(true)
    expect(can(user("BOD"), "timesheet.detail")).toBe(false)
  })
  it("Nhân viên Solace (SOLACE_STAFF) phục vụ nước: danh mục + xác nhận phiếu; HR không quản lý danh mục", () => {
    expect(can(user("SOLACE_STAFF"), "solace.catalog")).toBe(true)
    expect(can(user("SOLACE_STAFF"), "solace.counter")).toBe(true)
    expect(can(user("HR"), "solace.catalog")).toBe(false)
  })
  it("AC-156 Admin chỉ Wi-Fi văn phòng, người dùng, vai trò (+ nhật ký): không bảng công, không chi phí quà, không cấu hình điểm", () => {
    for (const p of ["network.manage", "user.create", "user.manage", "user_roles.manage", "roles.manage", "audit.view"] as const) expect(can(user("ADMIN"), p)).toBe(true)
    for (const p of ["timesheet.view", "rewards_report.view", "reward_rules.manage", "attendance.void", "attendance_settings.manage"] as const) {
      expect(can(user("ADMIN"), p)).toBe(false)
    }
  })
  it("AC-157 HR cấu hình điểm (hộp quà random), ngân sách, lịch, nội quy; tạo tài khoản; không gán vai trò, không Wi-Fi", () => {
    for (const p of ["reward_rules.manage", "attendance_settings.manage", "user.create", "employee.manage"] as const) expect(can(user("HR"), p)).toBe(true)
    expect(can(user("HR"), "network.manage")).toBe(false)
    expect(can(user("HR"), "roles.manage")).toBe(false)
  })
  it("chỉ MANAGER duyệt đơn; HR onboarding; Admin gán vai trò", () => {
    expect(can(user("HR"), "request.review")).toBe(false)
    expect(can(user("MANAGER"), "request.review")).toBe(true)
    expect(can(user("HR"), "employee.manage")).toBe(true)
    expect(can(user("ADMIN"), "user_roles.manage")).toBe(true)
    expect(can(user("HR"), "user_roles.manage")).toBe(false)
  })
})
