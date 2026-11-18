import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError, FieldError } from "@/lib/errors"
import { Prisma } from "@/lib/generated/prisma/client"
import { assertNotSelf } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"

/**
 * MOD-00 — onboarding nhân viên (FR-048, UC-023; SCR-024, SCR-025; API-057 → API-064; PER-022). PO 16/11/2026:
 * nhân viên đăng nhập SSO lần đầu → "Chờ onboarding"; HR gán công ty, phòng ban, vị trí, manager, mã NV rồi bấm
 * "Hoàn tất onboarding" (BR-035) → mới đăng ký thiết bị được. Vai trò (quyền) do Admin gán ở SCR-018; vị trí chỉ là chức danh;
 * manager = người duyệt đơn (BR-034, ADR-015). "Miễn chấm công" HR bật ở đây cho từng người (ADR-016 sửa 18/11/2026 —
 * không còn đi theo vai trò BOD): người được miễn không chấm, không điểm, không vào bảng công / hạng / vinh danh.
 */

type Client = Tx | typeof db
type Actor = { id: string }

export type EmployeeRow = {
  id: string
  fullName: string
  email: string
  employeeCode: string | null
  isBod: boolean
  /** Miễn chấm công (HR bật) */
  attendanceExempt: boolean
  companyId: string | null
  departmentId: string | null
  positionId: string | null
  managerId: string | null
  onboardedAt: Date | null
  reportCount: number
  hasDevice: boolean
}

/** API-057 listEmployees — toàn bộ người dùng (50–100 người): chờ onboarding trước, rồi theo tên. */
export async function listEmployees(client: Client): Promise<EmployeeRow[]> {
  const rows = await client.user.findMany({
    orderBy: { fullName: "asc" },
    // không cắt cứng — SCR-024 phân trang (lib/pagination.ts)
    select: {
      id: true, fullName: true, email: true, employeeCode: true, companyId: true, departmentId: true, positionId: true, managerId: true,
      onboardedAt: true, attendanceExempt: true, roles: { where: { role: "BOD" }, select: { role: true } },
      _count: { select: { reports: true, devices: { where: { status: { in: ["ACTIVE", "PENDING"] } } } } },
    },
  })
  return rows.map(({ _count, roles, ...r }) => ({ ...r, isBod: roles.length > 0, reportCount: _count.reports, hasDevice: _count.devices > 0 }))
}

/** Danh mục tổ chức cho SCR-024 / SCR-025: công ty, phòng ban (kèm trưởng phòng), vị trí — kèm số người. */
export async function listOrganization(client: Client) {
  const [companies, departments, positions] = await Promise.all([
    client.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, _count: { select: { users: true, departments: true } } } }),
    client.department.findMany({
      orderBy: [{ company: { name: "asc" } }, { name: "asc" }],
      select: { id: true, name: true, companyId: true, headId: true, head: { select: { fullName: true } }, _count: { select: { members: true } } },
    }),
    client.position.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, _count: { select: { users: true } } } }),
  ])
  return {
    companies: companies.map((c) => ({ id: c.id, name: c.name, userCount: c._count.users, departmentCount: c._count.departments })),
    departments: departments.map((d) => ({ id: d.id, name: d.name, companyId: d.companyId, headId: d.headId, headName: d.head?.fullName ?? null, userCount: d._count.members })),
    positions: positions.map((p) => ({ id: p.id, name: p.name, userCount: p._count.users })),
  }
}
export type Organization = Awaited<ReturnType<typeof listOrganization>>

/** Số người chờ onboarding (số đếm menu SCR-024). */
export const countPendingOnboarding = (client: Client) => client.user.count({ where: { onboardedAt: null } })

/** SCR-009 — thông tin onboarding của chính mình (chỉ xem). */
export async function myProfile(client: Client, userId: string) {
  const u = await client.user.findUnique({
    where: { id: userId },
    select: {
      onboardedAt: true, employeeCode: true, company: { select: { name: true } }, department: { select: { name: true } }, position: { select: { name: true } },
      manager: { select: { fullName: true } },
    },
  })
  if (!u) return null
  return { onboarded: !!u.onboardedAt, employeeCode: u.employeeCode, company: u.company?.name ?? null, department: u.department?.name ?? null, position: u.position?.name ?? null, manager: u.manager?.fullName ?? null }
}

/** BR-035 — đã hoàn tất onboarding chưa (chặn đăng ký / duyệt thiết bị). */
export async function isOnboarded(client: Client, userId: string) {
  return !!(await client.user.findUnique({ where: { id: userId }, select: { onboardedAt: true } }))?.onboardedAt
}

export type UpdateEmployeeInput = {
  userId: string
  companyId: string | null
  departmentId: string | null
  positionId: string | null
  managerId: string | null
  employeeCode: string | null
  /** Miễn chấm công (ADR-016 sửa 18/11/2026); không truyền = giữ nguyên */
  attendanceExempt?: boolean
  /** true = bấm "Hoàn tất onboarding" (người chưa onboarding) */
  complete?: boolean
}

/** BR-034 — tuyến báo cáo không vòng: đi ngược từ manager mới lên trên, gặp lại chính người này là vòng. */
async function assertNoCycle(tx: Tx, userId: string, managerId: string) {
  let cur: string | null = managerId
  for (let i = 0; cur && i < 100; i++) {
    if (cur === userId) throw new FieldError("managerId", "Không chọn được: người này đang (gián tiếp) quản lý người được chọn")
    const next: { managerId: string | null } | null = await tx.user.findUnique({ where: { id: cur }, select: { managerId: true } })
    cur = next?.managerId ?? null
  }
}

/**
 * API-058 updateEmployee — HR cập nhật thông tin onboarding (FR-048). Người đã onboarding hoặc bấm "Hoàn tất" phải đủ
 * công ty, phòng ban, vị trí, manager (BOD được trống manager) — BR-035. BR-001: HR không sửa dòng của mình.
 * Ghi nhật ký cũ → mới (FR-004).
 */
export async function updateEmployee(tx: Tx, actor: Actor, input: UpdateEmployeeInput) {
  assertNotSelf(actor, input.userId)
  await lockUser(tx, input.userId)
  const before = await tx.user.findUnique({
    where: { id: input.userId },
    select: {
      companyId: true, departmentId: true, positionId: true, managerId: true, employeeCode: true, onboardedAt: true, attendanceExempt: true,
      roles: { where: { role: "BOD" }, select: { role: true } },
    },
  })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy nhân viên")
  const isBod = before.roles.length > 0
  const attendanceExempt = input.attendanceExempt ?? before.attendanceExempt

  const employeeCode = input.employeeCode?.trim() || null
  if (employeeCode && employeeCode.length > 30) throw new FieldError("employeeCode", "Mã nhân viên tối đa 30 ký tự")
  if (input.departmentId && !input.companyId) throw new FieldError("companyId", "Chọn công ty trước khi chọn phòng ban")
  if (input.companyId && !(await tx.company.count({ where: { id: input.companyId } }))) throw new FieldError("companyId", "Công ty không còn tồn tại, vui lòng tải lại trang")
  if (input.departmentId && !(await tx.department.count({ where: { id: input.departmentId, companyId: input.companyId! } }))) {
    throw new FieldError("departmentId", "Phòng ban không thuộc công ty đã chọn")
  }
  if (input.positionId && !(await tx.position.count({ where: { id: input.positionId } }))) throw new FieldError("positionId", "Vị trí không còn tồn tại, vui lòng tải lại trang")
  if (input.managerId) {
    if (input.managerId === input.userId) throw new FieldError("managerId", "Không chọn chính người này làm manager")
    if (!(await tx.user.count({ where: { id: input.managerId } }))) throw new FieldError("managerId", "Không tìm thấy manager")
    await assertNoCycle(tx, input.userId, input.managerId)
  }

  const onboarding = !!before.onboardedAt || !!input.complete
  if (onboarding) {
    // BR-035 — đủ thông tin mới hoàn tất; người đã onboarding không được xoá trống
    if (!input.companyId) throw new FieldError("companyId", "Vui lòng chọn công ty")
    if (!input.departmentId) throw new FieldError("departmentId", "Vui lòng chọn phòng ban")
    if (!input.positionId) throw new FieldError("positionId", "Vui lòng chọn vị trí")
    // BOD / người miễn chấm công được trống manager (không có đơn công cần duyệt)
    if (!input.managerId && !isBod && !attendanceExempt) throw new FieldError("managerId", "Vui lòng chọn manager (người duyệt đơn)")
  }

  const data = {
    companyId: input.companyId, departmentId: input.departmentId, positionId: input.positionId, managerId: input.managerId, employeeCode,
    attendanceExempt,
    ...(!before.onboardedAt && input.complete ? { onboardedAt: new Date(), onboardedById: actor.id } : {}),
  }
  const prev = {
    companyId: before.companyId, departmentId: before.departmentId, positionId: before.positionId, managerId: before.managerId,
    employeeCode: before.employeeCode, attendanceExempt: before.attendanceExempt,
  }
  const onboardedAt = before.onboardedAt
  const changed = (Object.keys(prev) as (keyof typeof prev)[]).some((k) => data[k] !== prev[k]) || "onboardedAt" in data
  if (!changed) return { onboarded: !!onboardedAt }
  try {
    await tx.user.update({ where: { id: input.userId }, data })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new FieldError("employeeCode", "Mã nhân viên đã có người dùng")
    if (e instanceof Error && /manager_cycle/.test(e.message)) throw new FieldError("managerId", "Không chọn được: sẽ tạo vòng quản lý")
    throw e
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "onboardedAt" in data ? "user.onboard" : "user.employee", targetType: "user", targetId: input.userId,
    before: prev, after: { companyId: data.companyId, departmentId: data.departmentId, positionId: data.positionId, managerId: data.managerId, employeeCode, attendanceExempt },
  })
  return { onboarded: onboarding }
}

// ===== Danh mục tổ chức (SCR-025) =====

const catalogName = (raw: string, what: string) => {
  const name = raw.trim().replace(/\s+/g, " ")
  if (!name) throw new FieldError("name", `Vui lòng nhập tên ${what}`)
  if (name.length > 100) throw new FieldError("name", `Tên ${what} tối đa 100 ký tự`)
  return name
}

/** API-059 upsertPosition — thêm / đổi tên vị trí. Tên không trùng (không phân biệt hoa thường). */
export async function upsertPosition(tx: Tx, actor: Actor, input: { id?: string; name: string }) {
  const name = catalogName(input.name, "vị trí")
  const dup = await tx.position.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  if (dup) throw new FieldError("name", "Đã có vị trí này")
  if (input.id) {
    const old = await tx.position.findUnique({ where: { id: input.id } })
    if (!old) throw new AppError("NOT_FOUND", "Không tìm thấy vị trí")
    const row = await tx.position.update({ where: { id: input.id }, data: { name } })
    await writeAudit(tx, { actorId: actor.id, action: "position.upsert", targetType: "position", targetId: row.id, before: { name: old.name }, after: { name } })
    return row
  }
  const max = await tx.position.aggregate({ _max: { sortOrder: true } })
  const row = await tx.position.create({ data: { name, sortOrder: (max._max.sortOrder ?? 0) + 10 } })
  await writeAudit(tx, { actorId: actor.id, action: "position.upsert", targetType: "position", targetId: row.id, after: { name } })
  return row
}

/** API-060 deletePosition — chỉ xoá khi không còn ai giữ vị trí này (FK RESTRICT chặn lần cuối). */
export async function deletePosition(tx: Tx, actor: Actor, id: string) {
  const row = await tx.position.findUnique({ where: { id }, select: { name: true, _count: { select: { users: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy vị trí")
  if (row._count.users > 0) throw new AppError("CONFLICT", `Còn ${row._count.users} người giữ vị trí "${row.name}" — đổi vị trí cho họ trước`)
  await tx.position.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "position.delete", targetType: "position", targetId: id, before: { name: row.name } })
}

/** API-061 upsertCompany — thêm / đổi tên công ty. */
export async function upsertCompany(tx: Tx, actor: Actor, input: { id?: string; name: string }) {
  const name = catalogName(input.name, "công ty")
  const dup = await tx.company.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  if (dup) throw new FieldError("name", "Đã có công ty này")
  const old = input.id ? await tx.company.findUnique({ where: { id: input.id } }) : null
  if (input.id && !old) throw new AppError("NOT_FOUND", "Không tìm thấy công ty")
  const row = input.id ? await tx.company.update({ where: { id: input.id }, data: { name } }) : await tx.company.create({ data: { name } })
  await writeAudit(tx, { actorId: actor.id, action: "company.upsert", targetType: "company", targetId: row.id, ...(old ? { before: { name: old.name } } : {}), after: { name } })
  return row
}

/** API-062 deleteCompany — chỉ khi không còn nhân viên, không còn phòng ban. */
export async function deleteCompany(tx: Tx, actor: Actor, id: string) {
  const row = await tx.company.findUnique({ where: { id }, select: { name: true, _count: { select: { users: true, departments: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy công ty")
  if (row._count.users || row._count.departments) throw new AppError("CONFLICT", `"${row.name}" còn ${row._count.users} nhân viên, ${row._count.departments} phòng ban — chuyển / xoá trước`)
  await tx.company.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "company.delete", targetType: "company", targetId: id, before: { name: row.name } })
}

/** API-063 upsertDepartment — thêm / sửa phòng ban (tên không trùng trong công ty, trưởng phòng không bắt buộc). Không đổi công ty khi đã có người. */
export async function upsertDepartment(tx: Tx, actor: Actor, input: { id?: string; companyId: string; name: string; headId: string | null }) {
  const name = catalogName(input.name, "phòng ban")
  if (!(await tx.company.count({ where: { id: input.companyId } }))) throw new FieldError("companyId", "Vui lòng chọn công ty")
  if (input.headId && !(await tx.user.count({ where: { id: input.headId } }))) throw new FieldError("headId", "Không tìm thấy trưởng phòng")
  const dup = await tx.department.findFirst({
    where: { companyId: input.companyId, name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) },
  })
  if (dup) throw new FieldError("name", "Công ty này đã có phòng ban cùng tên")
  const data = { companyId: input.companyId, name, headId: input.headId }
  if (input.id) {
    const old = await tx.department.findUnique({ where: { id: input.id }, select: { companyId: true, name: true, headId: true, _count: { select: { members: true } } } })
    if (!old) throw new AppError("NOT_FOUND", "Không tìm thấy phòng ban")
    if (old.companyId !== input.companyId && old._count.members) throw new FieldError("companyId", "Phòng ban đang có nhân viên — không đổi công ty được")
    const row = await tx.department.update({ where: { id: input.id }, data })
    const prev = { companyId: old.companyId, name: old.name, headId: old.headId }
    await writeAudit(tx, { actorId: actor.id, action: "department.upsert", targetType: "department", targetId: row.id, before: prev, after: data })
    return row
  }
  const row = await tx.department.create({ data })
  await writeAudit(tx, { actorId: actor.id, action: "department.upsert", targetType: "department", targetId: row.id, after: data })
  return row
}

/** API-064 deleteDepartment — chỉ khi không còn nhân viên. */
export async function deleteDepartment(tx: Tx, actor: Actor, id: string) {
  const row = await tx.department.findUnique({ where: { id }, select: { name: true, _count: { select: { members: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy phòng ban")
  if (row._count.members) throw new AppError("CONFLICT", `"${row.name}" còn ${row._count.members} nhân viên — chuyển họ sang phòng khác trước`)
  await tx.department.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "department.delete", targetType: "department", targetId: id, before: { name: row.name } })
}
