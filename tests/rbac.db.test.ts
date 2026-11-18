/**
 * Test có database — M15 (ADR-019, ADR-020): RBAC user → role → permission lưu bảng; phân công nhiều công ty / vị trí.
 * Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from "@/lib/permissions"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL

describe.skipIf(!hasDb)("M15 RBAC & phân công (database)", async () => {
  const { db } = await import("@/lib/db")
  const accounts = await import("@/features/identity/accounts")
  const emp = await import("@/features/identity/employees")
  const req = await import("@/features/requests/requests")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)
  const t = () => randomUUID().slice(0, 8)
  const newUser = (tx: Tx, name: string) => {
    const k = t()
    return tx.user.create({ data: { email: `vitest-${k}@example.test`, fullName: `${name} ${k}` } })
  }
  const roleId = async (tx: Tx, code: string) => (await tx.role.findUniqueOrThrow({ where: { code } })).id

  it("migration nạp đúng danh mục quyền và bộ quyền mặc định của vai trò hệ thống (khớp lib/permissions.ts)", async () => {
    const perms = await db.permission.findMany({ select: { code: true } })
    expect(perms.map((p) => p.code).sort()).toEqual(Object.keys(PERMISSIONS).sort())
    const roles = await db.role.findMany({ where: { isSystem: true }, include: { permissions: true } })
    for (const [code, expected] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const r = roles.find((x) => x.code === code)
      expect(r, code).toBeTruthy()
      // Admin có thể đã chỉnh quyền trên SCR-030 — chỉ kiểm vai trò Admin luôn giữ quyền quản trị
      if (code === "ADMIN") expect(r!.permissions.map((p) => p.permissionCode)).toEqual(expect.arrayContaining(["roles.manage", "user_roles.manage"]))
      else expect(r!.permissions.map((p) => p.permissionCode).sort(), code).toEqual([...expected].sort())
    }
    expect(roles.filter((r) => r.implicit).map((r) => r.code).sort()).toEqual(["EMPLOYEE", "MANAGER"])
  })

  it("AC-158 không gán tay vai trò ngầm định; gán BOD → tự bật miễn chấm công; BR-001 không tự đổi vai trò", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const u = await newUser(tx, "U")
      await expect(accounts.setUserRoles(tx, admin, { userId: u.id, roleIds: [await roleId(tx, "EMPLOYEE")] })).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      await accounts.setUserRoles(tx, admin, { userId: u.id, roleIds: [await roleId(tx, "BOD")] })
      expect((await tx.user.findUniqueOrThrow({ where: { id: u.id } })).attendanceExempt).toBe(true)
      await expect(accounts.setUserRoles(tx, admin, { userId: admin.id, roleIds: [] })).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      // Database chặn lần cuối (đặt cuối — lỗi database làm hỏng transaction)
      const managerRole = await roleId(tx, "MANAGER")
      await expect(tx.userRole.create({ data: { userId: u.id, roleId: managerRole } })).rejects.toThrow(/implicit_role/)
    }))

  it("AC-159 vai trò tự tạo: Admin chọn quyền; vai trò Admin không bỏ được quyền quản trị; không xoá vai trò hệ thống", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const code = `KT_${t().toUpperCase().replace(/[^A-Z0-9]/g, "X")}`
      const { id } = await accounts.saveRole(tx, admin, { code, name: "Kế toán", description: null, permissions: ["timesheet.view", "rewards_report.view"] })
      expect((await tx.rolePermission.findMany({ where: { roleId: id } })).map((p) => p.permissionCode).sort()).toEqual(["rewards_report.view", "timesheet.view"])
      await expect(accounts.saveRole(tx, admin, { id: await roleId(tx, "ADMIN"), name: "Admin hệ thống", description: null, permissions: ["audit.view"] }))
        .rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      await expect(accounts.deleteRole(tx, admin, await roleId(tx, "HR"))).rejects.toMatchObject({ code: "CONFLICT" })
      await accounts.deleteRole(tx, admin, id)
    }))

  it("AC-160 một nhân viên hai công ty: đúng một phân công chính; quản lý của phân công nào cũng duyệt được đơn; không tạo vòng quản lý", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const m1 = await newUser(tx, "QL1")
      const m2 = await newUser(tx, "QL2")
      const c = await newUser(tx, "C")
      const co1 = await tx.company.create({ data: { name: `Cty A ${t()}` } })
      const co2 = await tx.company.create({ data: { name: `Cty B ${t()}`, parentId: co1.id } })
      const base = { userId: c.id, departmentId: null, positionId: null, workLocationId: null, employmentType: "FULL_TIME" as const, startDate: null }
      const a1 = await emp.saveAssignment(tx, hr, { ...base, companyId: co1.id, managerId: m1.id, isPrimary: false })
      await emp.saveAssignment(tx, hr, { ...base, companyId: co2.id, managerId: m2.id, isPrimary: true })
      const rows = await tx.employeeAssignment.findMany({ where: { userId: c.id } })
      expect(rows.filter((r) => r.isPrimary)).toHaveLength(1)
      expect(rows.find((r) => r.id === a1.id)!.isPrimary).toBe(false)
      // Đơn của C: cả hai quản lý thấy và duyệt được
      const r = await req.submitRequest(tx, c, { kind: "LEAVE", fromDate: "2026-11-30", toDate: "2026-11-30", part: "FULL", leaveType: "ANNUAL", reason: "Việc nhà" }, "2026-11-18")
      expect((await req.listPendingRequests(tx, m1.id)).map((x) => x.id)).toContain(r.id)
      expect((await req.listPendingRequests(tx, m2.id)).map((x) => x.id)).toContain(r.id)
      await req.reviewRequest(tx, m1, "LEAVE", r.id, "APPROVE", undefined, { today: "2026-11-18" })
      // Vòng: C đang được M1 quản lý → không cho M1 nhận C làm quản lý
      await expect(emp.saveAssignment(tx, hr, { ...base, userId: m1.id, companyId: co1.id, managerId: c.id, isPrimary: true })).rejects.toMatchObject({ field: "managerId" })
      // Cây công ty không vòng
      await expect(emp.upsertCompany(tx, hr, { id: co1.id, name: co1.name, parentId: co2.id })).rejects.toMatchObject({ field: "parentId" })
    }))
})
