/**
 * Test có database — M13 / M15 (FR-048, UC-023; ADR-020): onboarding bằng phân công (công ty, phòng ban, vị trí, quản lý — BR-035),
 * quản lý trực tiếp duyệt đơn (BR-034), miễn chấm công (ADR-016), danh mục tổ chức, khoá kỳ đã chốt công (BR-036).
 * Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { SaveAssignmentInput, UpdateEmployeeInput } from "@/features/identity/employees"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TODAY = "2026-11-18" // Thứ 4
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("M13 / M15 onboarding, quản lý duyệt đơn, miễn chấm công, chốt công (database)", async () => {
  const { db } = await import("@/lib/db")
  const emp = await import("@/features/identity/employees")
  const req = await import("@/features/requests/requests")
  const review = await import("@/features/devices/review")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const t = () => randomUUID().slice(0, 8)
  /** Công ty + phòng ban + vị trí riêng cho mỗi test */
  const org = async (tx: Tx) => {
    const company = await tx.company.create({ data: { name: `Cty ${t()}` } })
    const dept = await tx.department.create({ data: { companyId: company.id, name: "Kinh doanh" } })
    const position = await tx.position.create({ data: { name: `Vị trí ${t()}` } })
    return { company, dept, position }
  }
  /** Người dùng; có `managerId` thì kèm một phân công chính ở công ty thử */
  const newUser = async (tx: Tx, name: string, managerId?: string) => {
    const k = t()
    const u = await tx.user.create({ data: { email: `vitest-${k}@example.test`, fullName: `${name} ${k}` } })
    if (managerId) {
      const company = await tx.company.create({ data: { name: `Cty ${t()}` } })
      await tx.employeeAssignment.create({ data: { userId: u.id, companyId: company.id, managerId, isPrimary: true } })
    }
    return u
  }
  const leave = (date: string) => ({ kind: "LEAVE" as const, fromDate: date, toDate: date, part: "FULL" as const, leaveType: "ANNUAL" as const, reason: "Việc nhà" })
  const profile = (u: { id: string }, patch: Partial<UpdateEmployeeInput> = {}): UpdateEmployeeInput => ({ userId: u.id, employeeCode: null, ...patch })
  const assign = (u: { id: string }, companyId: string, patch: Partial<SaveAssignmentInput> = {}): SaveAssignmentInput => ({
    userId: u.id, companyId, departmentId: null, positionId: null, managerId: null, workLocationId: null, employmentType: "FULL_TIME",
    startDate: null, isPrimary: true, ...patch,
  })
  const opts = { today: TODAY, timeZone: TZ }

  it("AC-127 C có quản lý M: C gửi đơn → M thấy và duyệt được; quản lý khác và HR không thấy, không duyệt được", () =>
    inRollback(async (tx) => {
      const m = await newUser(tx, "M")
      const other = await newUser(tx, "Quản lý khác")
      const hr = await newUser(tx, "HR")
      await tx.userRole.create({ data: { userId: hr.id, roleId: (await tx.role.findUniqueOrThrow({ where: { code: "HR" } })).id } })
      const c = await newUser(tx, "C", m.id)
      await newUser(tx, "Người của quản lý khác", other.id)

      const r = await req.submitRequest(tx, c, leave("2026-11-19"), TODAY)
      expect((await req.listPendingRequests(tx, m.id)).map((x) => x.id)).toContain(r.id)
      expect((await req.listPendingRequests(tx, other.id)).map((x) => x.id)).not.toContain(r.id)
      expect(await req.countPendingRequests(tx, m.id)).toBe(1)
      expect(await req.approverOf(tx, c.id)).toMatchObject({ id: m.id })

      await expect(req.reviewRequest(tx, other, "LEAVE", r.id, "APPROVE", undefined, opts)).rejects.toMatchObject({ code: "FORBIDDEN" })
      await expect(req.reviewRequest(tx, hr, "LEAVE", r.id, "APPROVE", undefined, opts)).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(await req.reviewRequest(tx, m, "LEAVE", r.id, "APPROVE", undefined, opts)).toEqual({ status: "APPROVED" })
      expect((await req.listReviewedRequests(tx, m.id)).find((x) => x.id === r.id)).toMatchObject({ status: "APPROVED", reviewedBy: m.fullName })
    }))

  it("AC-131 đổi quản lý khi đơn đang chờ → đơn sang quản lý mới; chưa có quản lý → đơn vẫn gửi được, không ai duyệt", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const m1 = await newUser(tx, "M1")
      const m2 = await newUser(tx, "M2")
      const c = await newUser(tx, "C")
      const { company } = await org(tx)
      expect(await req.approverOf(tx, c.id)).toBeNull()
      const r = await req.submitRequest(tx, c, leave("2026-11-20"), TODAY)
      expect(r.status).toBe("PENDING")
      await expect(req.reviewRequest(tx, m1, "LEAVE", r.id, "APPROVE", undefined, opts)).rejects.toMatchObject({ code: "FORBIDDEN" })

      // Phân công (chưa hoàn tất onboarding) được phép thiếu phòng ban / vị trí
      const a = await emp.saveAssignment(tx, hr, assign(c, company.id, { managerId: m1.id }))
      expect((await req.listPendingRequests(tx, m1.id)).map((x) => x.id)).toContain(r.id)
      await emp.saveAssignment(tx, hr, assign(c, company.id, { id: a.id, managerId: m2.id }))
      expect((await req.listPendingRequests(tx, m1.id)).map((x) => x.id)).not.toContain(r.id)
      await expect(req.reviewRequest(tx, m1, "LEAVE", r.id, "REJECT", "Không", opts)).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(await req.reviewRequest(tx, m2, "LEAVE", r.id, "REJECT", "Trùng lịch dự án", opts)).toEqual({ status: "REJECTED" })
    }))

  it("AC-132 hoàn tất onboarding: thiếu phân công / phòng ban / vị trí / quản lý → lỗi; phòng ban khác công ty → chặn; đủ → lưu người bấm + nhật ký", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const m = await newUser(tx, "M")
      const c = await newUser(tx, "C")
      const { company, dept, position } = await org(tx)
      const other = await org(tx)
      expect(await emp.isOnboarded(tx, c.id)).toBe(false)
      const before = await emp.countPendingOnboarding(tx)

      await expect(emp.updateEmployee(tx, hr, profile(c, { complete: true }))).rejects.toMatchObject({ field: "assignments" })
      await expect(emp.saveAssignment(tx, hr, assign(c, company.id, { departmentId: other.dept.id }))).rejects.toMatchObject({ field: "departmentId" })
      const a = await emp.saveAssignment(tx, hr, assign(c, company.id))
      await expect(emp.updateEmployee(tx, hr, profile(c, { complete: true }))).rejects.toMatchObject({ message: expect.stringContaining("phòng ban") })
      await emp.saveAssignment(tx, hr, assign(c, company.id, { id: a.id, departmentId: dept.id }))
      await expect(emp.updateEmployee(tx, hr, profile(c, { complete: true }))).rejects.toMatchObject({ message: expect.stringContaining("vị trí") })
      await emp.saveAssignment(tx, hr, assign(c, company.id, { id: a.id, departmentId: dept.id, positionId: position.id }))
      await expect(emp.updateEmployee(tx, hr, profile(c, { complete: true }))).rejects.toMatchObject({ message: expect.stringContaining("quản lý") })
      await emp.saveAssignment(tx, hr, assign(c, company.id, { id: a.id, departmentId: dept.id, positionId: position.id, managerId: m.id }))

      const code = ` NV-${t()} `
      expect(await emp.updateEmployee(tx, hr, profile(c, { employeeCode: code, complete: true }))).toEqual({ onboarded: true })
      const saved = await tx.user.findUniqueOrThrow({ where: { id: c.id } })
      expect(saved).toMatchObject({ onboardedById: hr.id, employeeCode: code.trim() })
      expect(saved.onboardedAt).toBeInstanceOf(Date)
      expect(await emp.countPendingOnboarding(tx)).toBe(before - 1)
      expect(await tx.auditLog.count({ where: { actorId: hr.id, action: "user.onboard", targetId: c.id } })).toBe(1)
      expect(await emp.myProfile(tx, c.id)).toMatchObject({ onboarded: true, company: company.name, department: "Kinh doanh", manager: m.fullName })
      // Đã onboarding: không xoá được phân công cuối cùng (BR-035)
      await expect(emp.deleteAssignment(tx, hr, a.id)).rejects.toMatchObject({ code: "CONFLICT" })
    }))

  it("AC-132 BR-001 / BR-034: HR không sửa dòng của mình; không tự làm quản lý; không tạo vòng; mã NV trùng → lỗi", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const a = await newUser(tx, "A")
      const b = await newUser(tx, "B", a.id)
      const c = await newUser(tx, "C", b.id)
      const { company } = await org(tx)
      await expect(emp.updateEmployee(tx, hr, profile(hr))).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await expect(emp.saveAssignment(tx, hr, assign(hr, company.id))).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await expect(emp.saveAssignment(tx, hr, assign(c, company.id, { managerId: c.id, isPrimary: false }))).rejects.toMatchObject({ field: "managerId" })
      // A → B → C; chọn C làm quản lý của A tạo vòng
      await expect(emp.saveAssignment(tx, hr, assign(a, company.id, { managerId: c.id }))).rejects.toMatchObject({ field: "managerId" })
      const code = `NV-${t()}`
      await emp.updateEmployee(tx, hr, profile(b, { employeeCode: code }))
      await expect(emp.updateEmployee(tx, hr, profile(c, { employeeCode: code }))).rejects.toMatchObject({ field: "employeeCode" })
    }))

  // Lỗi database làm hỏng transaction — mỗi test chỉ một lần ghi bị chặn, đặt cuối
  it("BR-034 database: trigger chặn vòng quản lý khi ghi thẳng", () =>
    inRollback(async (tx) => {
      const a = await newUser(tx, "A")
      const b = await newUser(tx, "B", a.id)
      const { company } = await org(tx)
      await expect(tx.employeeAssignment.create({ data: { userId: a.id, companyId: company.id, managerId: b.id } })).rejects.toThrow(/manager_cycle/)
    }))

  it("BR-034 database: CHECK không ai là quản lý của chính mình", () =>
    inRollback(async (tx) => {
      const a = await newUser(tx, "A")
      const { company } = await org(tx)
      await expect(tx.employeeAssignment.create({ data: { userId: a.id, companyId: company.id, managerId: a.id } })).rejects.toThrow(/manager_not_self|manager_cycle/)
    }))

  it("ADR-020 database: mỗi người đúng một phân công chính (unique một phần)", () =>
    inRollback(async (tx) => {
      const a = await newUser(tx, "A")
      const one = await org(tx)
      const two = await org(tx)
      await tx.employeeAssignment.create({ data: { userId: a.id, companyId: one.company.id, isPrimary: true } })
      await expect(tx.employeeAssignment.create({ data: { userId: a.id, companyId: two.company.id, isPrimary: true } })).rejects.toThrow()
    }))

  it("BR-035 chưa onboarding → HR không bật được ngoại lệ thiết bị; xong onboarding → bật được", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await expect(review.grantDeviceException(tx, hr, { userId: c.id, days: 3, reason: "Máy cũ" }, TZ)).rejects.toMatchObject({ code: "NOT_ONBOARDED" })
      await tx.user.update({ where: { id: c.id }, data: { onboardedAt: new Date() } })
      await expect(review.grantDeviceException(tx, hr, { userId: c.id, days: 3, reason: "Máy cũ" }, TZ)).resolves.toBeTruthy()
    }))

  it("ADR-016 (sửa 18/11 lần 2): BOD tự miễn chấm công khi được gán vai trò; HR bật cho người khác; người miễn không cần quản lý, không được cộng điểm", () =>
    inRollback(async (tx) => {
      const { adjustPoints } = await import("@/features/rewards/wallet")
      const hr = await newUser(tx, "HR")
      const b = await newUser(tx, "BOD")
      const n = await newUser(tx, "N")
      const { company, dept, position } = await org(tx)
      await tx.userRole.create({ data: { userId: b.id, roleId: (await tx.role.findUniqueOrThrow({ where: { code: "BOD" } })).id } })
      expect((await tx.user.findUniqueOrThrow({ where: { id: b.id } })).attendanceExempt).toBe(true)
      await emp.saveAssignment(tx, hr, assign(b, company.id, { departmentId: dept.id, positionId: position.id }))
      expect(await emp.updateEmployee(tx, hr, profile(b, { complete: true }))).toEqual({ onboarded: true })
      await emp.saveAssignment(tx, hr, assign(n, company.id, { departmentId: dept.id, positionId: position.id }))
      expect(await emp.updateEmployee(tx, hr, profile(n, { attendanceExempt: true, complete: true }))).toEqual({ onboarded: true })
      expect((await tx.user.findUniqueOrThrow({ where: { id: n.id } })).attendanceExempt).toBe(true)
      const log = await tx.auditLog.findFirstOrThrow({ where: { targetId: n.id, action: "user.onboard" } })
      expect(log.after).toMatchObject({ attendanceExempt: true })
      await expect(adjustPoints(tx, hr, { userId: n.id, amount: 10, reason: "Thử" })).rejects.toMatchObject({ code: "ATTENDANCE_EXEMPT" })
    }))

  it("danh mục tổ chức: tên trùng → lỗi tại ô; còn phân công / phòng ban → không xoá được; bộ phận cùng công ty; trống → xoá được", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const name = `Cty ${t()}`
      const co = await emp.upsertCompany(tx, hr, { name: `  ${name}  ` })
      expect(co.name).toBe(name)
      await expect(emp.upsertCompany(tx, hr, { name: name.toUpperCase() })).rejects.toMatchObject({ field: "name" })
      const d = await emp.upsertDepartment(tx, hr, { companyId: co.id, name: "Kế toán", headId: null })
      await expect(emp.upsertDepartment(tx, hr, { companyId: co.id, name: "kế toán", headId: null })).rejects.toMatchObject({ field: "name" })
      const other = await org(tx)
      await expect(emp.upsertDepartment(tx, hr, { companyId: co.id, name: "Bộ phận X", headId: null, parentId: other.dept.id })).rejects.toMatchObject({ field: "parentId" })
      const sub = await emp.upsertDepartment(tx, hr, { companyId: co.id, name: "Thuế", headId: null, parentId: d.id })
      await expect(emp.deleteCompany(tx, hr, co.id)).rejects.toMatchObject({ code: "CONFLICT" })
      const p = await emp.upsertPosition(tx, hr, { name: `Trưởng phòng ${t()}` })
      const a = await emp.saveAssignment(tx, hr, assign(c, co.id, { departmentId: sub.id, positionId: p.id }))
      expect((await emp.myProfile(tx, c.id))?.assignments[0]).toMatchObject({ department: "Kế toán", division: "Thuế" })
      expect((await emp.listOrganization(tx)).departments.find((x) => x.id === sub.id)?.userCount).toBe(1)
      await expect(emp.deleteDepartment(tx, hr, d.id)).rejects.toMatchObject({ code: "CONFLICT" })
      await expect(emp.deletePosition(tx, hr, p.id)).rejects.toMatchObject({ code: "CONFLICT" })
      await emp.deleteAssignment(tx, hr, a.id)
      await emp.deleteDepartment(tx, hr, sub.id)
      await emp.deleteDepartment(tx, hr, d.id)
      await emp.deletePosition(tx, hr, p.id)
      await emp.deleteCompany(tx, hr, co.id)
      expect(await tx.company.count({ where: { id: co.id } })).toBe(0)
    }))

  it("AC-133 chốt công ngày 27: từ 28/11 đơn của kỳ đến 27/11 không tạo, hủy, duyệt được; ngày 27/11 vẫn duyệt được", () =>
    inRollback(async (tx) => {
      const m = await newUser(tx, "M")
      const c = await newUser(tx, "C", m.id)
      const r = await req.submitRequest(tx, c, leave("2026-11-27"), "2026-11-25")
      const r2 = await req.submitRequest(tx, c, leave("2026-11-26"), "2026-11-25")
      // 28/11: kỳ 28/10 → 27/11 đã chốt
      await expect(req.reviewRequest(tx, m, "LEAVE", r.id, "APPROVE", undefined, { today: "2026-11-28", timeZone: TZ })).rejects.toMatchObject({ code: "PERIOD_LOCKED" })
      await expect(req.cancelRequest(tx, c, "LEAVE", r.id, "2026-11-28")).rejects.toMatchObject({ code: "PERIOD_LOCKED" })
      await expect(req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-27", inTime: "08:30", outTime: "17:30", reason: "Quên" }, "2026-11-28")).rejects.toMatchObject({
        code: "PERIOD_LOCKED",
      })
      // 27/11: vẫn trong kỳ — duyệt được
      expect(await req.reviewRequest(tx, m, "LEAVE", r2.id, "APPROVE", undefined, { today: "2026-11-27", timeZone: TZ })).toEqual({ status: "APPROVED" })
    }))
})
