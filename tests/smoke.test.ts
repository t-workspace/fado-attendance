import { describe, expect, it } from "vitest"
import { clientIpFrom } from "@/lib/client-ip"
import { AppError } from "@/lib/errors"
import { assertNotSelf, hasRole } from "@/lib/rbac"

describe("smoke — nền tảng", () => {
  it("BR-001 chặn tự thao tác cho chính mình", () => {
    expect(() => assertNotSelf({ id: "u1" }, "u1")).toThrow(AppError)
    expect(() => assertNotSelf({ id: "u1" }, "u2")).not.toThrow()
  })

  it("mọi người dùng có vai trò Nhân viên, vai trò khác cộng dồn", () => {
    expect(hasRole({ roles: ["EMPLOYEE", "HR"] }, "HR")).toBe(true)
    expect(hasRole({ roles: ["EMPLOYEE"] }, "ADMIN")).toBe(false)
  })

  it("AC-025 chỉ tin IP do proxy gắn, bỏ phần trình duyệt tự gửi", () => {
    expect(clientIpFrom("203.0.113.9, 198.51.100.7", 1)).toBe("198.51.100.7")
    expect(clientIpFrom(null, 1)).toBeNull()
  })
})
