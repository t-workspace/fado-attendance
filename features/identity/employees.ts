import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError, FieldError } from "@/lib/errors"
import { Prisma, type EmploymentType } from "@/lib/generated/prisma/client"
import { assertNotSelf } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"

/**
 * MOD-00 — nhân viên & tổ chức (FR-048, UC-023; SCR-024, SCR-025; API-057 → API-064, API-069, API-078, API-079; PER-022). ADR-020 (PO 18/11/2026): một nhân viên
 * thuộc nhiều công ty với nhiều vị trí (`employee_assignments`), mỗi phân công có quản lý trực tiếp riêng; đúng một phân công chính
 * dùng cho hiển thị, bảng công, vinh danh. Công ty có công ty mẹ; phòng ban có bộ phận con (cùng công ty).
 * Vai trò (quyền) do Admin gán ở SCR-018; vị trí chỉ là chức danh; quản lý trực tiếp = người duyệt đơn (BR-034, ADR-015).
 * "Miễn chấm công": BOD tự bật khi được gán vai trò; HR bật cho từng người ở đây (ADR-016).
 */

type Client = Tx | typeof db
type Actor = { id: string }
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)

export const EMPLOYMENT_TYPES: EmploymentType[] = ["FULL_TIME", "PART_TIME", "PROBATION", "INTERN", "CONTRACTOR"]
export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Toàn thời gian",
  PART_TIME: "Bán thời gian",
  PROBATION: "Thử việc",
  INTERN: "Thực tập",
  CONTRACTOR: "Cộng tác viên",
}

export type AssignmentRow = {
  id: string
  companyId: string
  departmentId: string | null
  positionId: string | null
  managerId: string | null
  workLocationId: string | null
  employmentType: EmploymentType
  /** "YYYY-MM-DD" */
  startDate: string | null
  isPrimary: boolean
}

export type EmployeeRow = {
  id: string
  fullName: string
  email: string
  employeeCode: string | null
  isBod: boolean
  /** Miễn chấm công (BOD / HR bật) */
  attendanceExempt: boolean
  onboardedAt: Date | null
  disabled: boolean
  /** Số người nhận người này làm quản lý trực tiếp (qua mọi phân công) */
  reportCount: number
  hasDevice: boolean
  /** Phân công chính trước */
  assignments: AssignmentRow[]
}

const ASSIGNMENT_SELECT = {
  id: true, companyId: true, departmentId: true, positionId: true, managerId: true, workLocationId: true, employmentType: true,
  startDate: true, isPrimary: true,
} as const
const toAssignment = (a: Omit<AssignmentRow, "startDate"> & { startDate: Date | null }): AssignmentRow => ({ ...a, startDate: toYmd(a.startDate) })
const ORDER = [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }]

/** API-057 listEmployees — toàn bộ người dùng (50–100 người): chờ onboarding trước, rồi theo tên. */
export async function listEmployees(client: Client): Promise<EmployeeRow[]> {
  const rows = await client.user.findMany({
    orderBy: { fullName: "asc" },
    // không cắt cứng — SCR-024 phân trang (lib/pagination.ts)
    select: {
      id: true, fullName: true, email: true, employeeCode: true, onboardedAt: true, attendanceExempt: true, disabledAt: true,
      roles: { where: { role: { code: "BOD" } }, select: { roleId: true } },
      assignments: { select: ASSIGNMENT_SELECT, orderBy: ORDER },
      managedAssignments: { select: { userId: true } },
      _count: { select: { devices: { where: { status: { in: ["ACTIVE", "PENDING"] } } } } },
    },
  })
  return rows.map(({ _count, roles, assignments, managedAssignments, disabledAt, ...r }) => ({
    ...r,
    disabled: !!disabledAt,
    isBod: roles.length > 0,
    reportCount: new Set(managedAssignments.map((a) => a.userId)).size,
    hasDevice: _count.devices > 0,
    assignments: assignments.map(toAssignment),
  }))
}

/** Danh mục tổ chức cho SCR-024 / SCR-025: công ty (công ty mẹ), phòng ban / bộ phận (trưởng phòng), vị trí, nơi làm việc — kèm số người. */
export async function listOrganization(client: Client) {
  const [companies, departments, positions, workLocations] = await Promise.all([
    client.company.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, parentId: true, _count: { select: { assignments: true, departments: true, children: true } } },
    }),
    client.department.findMany({
      orderBy: [{ company: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true, name: true, companyId: true, parentId: true, headId: true, head: { select: { fullName: true } },
        _count: { select: { assignments: true, children: true } },
      },
    }),
    client.position.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, _count: { select: { assignments: true } } } }),
    client.workLocation.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, address: true, _count: { select: { assignments: true } } } }),
  ])
  return {
    companies: companies.map((c) => ({
      id: c.id, name: c.name, parentId: c.parentId, userCount: c._count.assignments, departmentCount: c._count.departments, childCount: c._count.children,
    })),
    departments: departments.map((d) => ({
      id: d.id, name: d.name, companyId: d.companyId, parentId: d.parentId, headId: d.headId, headName: d.head?.fullName ?? null,
      userCount: d._count.assignments, childCount: d._count.children,
    })),
    positions: positions.map((p) => ({ id: p.id, name: p.name, userCount: p._count.assignments })),
    workLocations: workLocations.map((w) => ({ id: w.id, name: w.name, address: w.address, userCount: w._count.assignments })),
  }
}
export type Organization = Awaited<ReturnType<typeof listOrganization>>

/** Số người chờ onboarding (số đếm menu SCR-024). */
export const countPendingOnboarding = (client: Client) => client.user.count({ where: { onboardedAt: null, disabledAt: null } })

/** Tên phòng ban / bộ phận để hiển thị: phòng ban con là "bộ phận" của phòng ban cha. */
function unitNames(d: { name: string; parent: { name: string } | null } | null) {
  if (!d) return { department: null, division: null }
  return d.parent ? { department: d.parent.name, division: d.name } : { department: d.name, division: null }
}

const PROFILE_ASSIGNMENT = {
  id: true, isPrimary: true, employmentType: true, startDate: true,
  company: { select: { name: true } },
  department: { select: { name: true, parent: { select: { name: true } } } },
  position: { select: { name: true } },
  manager: { select: { fullName: true } },
  workLocation: { select: { name: true, address: true } },
} as const

export type ProfileAssignment = {
  id: string
  isPrimary: boolean
  company: string
  department: string | null
  division: string | null
  position: string | null
  manager: string | null
  employmentType: string
  startDate: string | null
  workLocation: string | null
}

/** SCR-027 / SCR-009 — thông tin công việc của chính mình (chỉ xem): mọi phân công, phân công chính trước. */
export async function myProfile(client: Client, userId: string) {
  const u = await client.user.findUnique({
    where: { id: userId },
    select: { onboardedAt: true, employeeCode: true, assignments: { select: PROFILE_ASSIGNMENT, orderBy: ORDER } },
  })
  if (!u) return null
  const assignments: ProfileAssignment[] = u.assignments.map((a) => ({
    id: a.id,
    isPrimary: a.isPrimary,
    company: a.company.name,
    ...unitNames(a.department),
    position: a.position?.name ?? null,
    manager: a.manager?.fullName ?? null,
    employmentType: EMPLOYMENT_LABELS[a.employmentType],
    startDate: toYmd(a.startDate),
    workLocation: a.workLocation ? [a.workLocation.name, a.workLocation.address].filter(Boolean).join(" — ") : null,
  }))
  const primary = assignments[0] ?? null
  return {
    onboarded: !!u.onboardedAt,
    employeeCode: u.employeeCode,
    assignments,
    // Tương thích các màn hình cũ (SCR-009): phân công chính
    company: primary?.company ?? null,
    department: primary?.division ?? primary?.department ?? null,
    position: primary?.position ?? null,
    manager: primary?.manager ?? null,
  }
}

/**
 * Phân công chính của nhiều người (bảng công, vinh danh, Excel): công ty, phòng ban (tên bộ phận nếu là phòng ban con), vị trí.
 * Dùng `select` này trong `user.findMany`.
 */
export const PRIMARY_ASSIGNMENT_SELECT = {
  assignments: {
    where: { isPrimary: true },
    take: 1,
    select: { company: { select: { name: true } }, department: { select: { name: true } }, position: { select: { name: true } } },
  },
} as const
export function primaryUnit(u: { assignments: { company: { name: string }; department: { name: string } | null; position: { name: string } | null }[] }) {
  const a = u.assignments[0]
  return { company: a?.company.name ?? null, department: a?.department?.name ?? null, position: a?.position?.name ?? null }
}

/** BR-035 — đã hoàn tất onboarding chưa (chặn đăng ký / duyệt thiết bị). */
export async function isOnboarded(client: Client, userId: string) {
  return !!(await client.user.findUnique({ where: { id: userId }, select: { onboardedAt: true } }))?.onboardedAt
}

// ===== Hồ sơ (API-058) =====

export type UpdateEmployeeInput = {
  userId: string
  employeeCode: string | null
  /** Miễn chấm công (ADR-016); không truyền = giữ nguyên */
  attendanceExempt?: boolean
  /** true = bấm "Hoàn tất onboarding" (người chưa onboarding) */
  complete?: boolean
}

/** BR-035 — đủ điều kiện hoàn tất onboarding: có phân công chính đủ công ty, phòng ban, vị trí, quản lý (BOD / miễn chấm công được trống). */
async function assertOnboardingComplete(tx: Tx, userId: string, exempt: boolean) {
  const primary = await tx.employeeAssignment.findFirst({ where: { userId, isPrimary: true } })
  if (!primary) throw new FieldError("assignments", "Thêm ít nhất một phân công (công ty, phòng ban, vị trí, quản lý) trước khi hoàn tất")
  if (!primary.departmentId) throw new FieldError("assignments", "Phân công chính chưa có phòng ban")
  if (!primary.positionId) throw new FieldError("assignments", "Phân công chính chưa có vị trí")
  if (!primary.managerId && !exempt) throw new FieldError("assignments", "Phân công chính chưa có quản lý trực tiếp (người duyệt đơn)")
}

/**
 * API-058 updateEmployee — HR cập nhật mã NV, miễn chấm công, bấm "Hoàn tất onboarding" (FR-048, BR-035). BR-001: HR không sửa dòng
 * của mình. Ghi nhật ký cũ → mới (FR-004).
 */
export async function updateEmployee(tx: Tx, actor: Actor, input: UpdateEmployeeInput) {
  assertNotSelf(actor, input.userId)
  await lockUser(tx, input.userId)
  const before = await tx.user.findUnique({
    where: { id: input.userId },
    select: { employeeCode: true, onboardedAt: true, attendanceExempt: true, roles: { where: { role: { code: "BOD" } }, select: { roleId: true } } },
  })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy nhân viên")
  const attendanceExempt = input.attendanceExempt ?? before.attendanceExempt
  const employeeCode = input.employeeCode?.trim() || null
  if (employeeCode && employeeCode.length > 30) throw new FieldError("employeeCode", "Mã nhân viên tối đa 30 ký tự")
  if (before.onboardedAt || input.complete) await assertOnboardingComplete(tx, input.userId, attendanceExempt || before.roles.length > 0)

  const data = {
    employeeCode, attendanceExempt,
    ...(!before.onboardedAt && input.complete ? { onboardedAt: new Date(), onboardedById: actor.id } : {}),
  }
  const prev = { employeeCode: before.employeeCode, attendanceExempt: before.attendanceExempt }
  const changed = prev.employeeCode !== employeeCode || prev.attendanceExempt !== attendanceExempt || "onboardedAt" in data
  if (!changed) return { onboarded: !!before.onboardedAt }
  try {
    await tx.user.update({ where: { id: input.userId }, data })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new FieldError("employeeCode", "Mã nhân viên đã có người dùng")
    throw e
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "onboardedAt" in data ? "user.onboard" : "user.employee", targetType: "user", targetId: input.userId,
    before: prev, after: { employeeCode, attendanceExempt },
  })
  return { onboarded: !!before.onboardedAt || !!input.complete }
}

// ===== Phân công (API-069, API-078) =====

export type SaveAssignmentInput = {
  id?: string
  userId: string
  companyId: string
  departmentId: string | null
  positionId: string | null
  managerId: string | null
  workLocationId: string | null
  employmentType: EmploymentType
  startDate: string | null
  isPrimary: boolean
}

/** BR-034 — tuyến báo cáo không vòng (qua mọi phân công): đi ngược từ quản lý mới lên, gặp lại người này là vòng. */
async function assertNoCycle(tx: Tx, userId: string, managerId: string) {
  let frontier = [managerId]
  const seen = new Set<string>()
  for (let depth = 0; frontier.length && depth < 100; depth++) {
    if (frontier.includes(userId)) throw new FieldError("managerId", "Không chọn được: người này đang (gián tiếp) quản lý người được chọn")
    frontier.forEach((id) => seen.add(id))
    const up = await tx.employeeAssignment.findMany({ where: { userId: { in: frontier }, managerId: { not: null } }, select: { managerId: true } })
    frontier = [...new Set(up.map((a) => a.managerId!))].filter((id) => !seen.has(id))
  }
}

/**
 * API-069 saveAssignment — thêm / sửa một phân công (công ty, phòng ban / bộ phận, vị trí, quản lý trực tiếp, nơi làm việc, loại hình,
 * ngày vào làm). Phân công đầu tiên luôn là phân công chính; chọn "chính" ở phân công khác thì phân công chính cũ bỏ cờ.
 * Đổi quản lý: đơn đang chờ chuyển sang quản lý mới (người duyệt đọc theo phân công lúc duyệt — BR-034).
 */
export async function saveAssignment(tx: Tx, actor: Actor, input: SaveAssignmentInput) {
  assertNotSelf(actor, input.userId)
  await lockUser(tx, input.userId)
  if (!(await tx.user.count({ where: { id: input.userId } }))) throw new AppError("NOT_FOUND", "Không tìm thấy nhân viên")
  if (!(await tx.company.count({ where: { id: input.companyId } }))) throw new FieldError("companyId", "Vui lòng chọn công ty")
  if (input.departmentId && !(await tx.department.count({ where: { id: input.departmentId, companyId: input.companyId } }))) {
    throw new FieldError("departmentId", "Phòng ban không thuộc công ty đã chọn")
  }
  if (input.positionId && !(await tx.position.count({ where: { id: input.positionId } }))) throw new FieldError("positionId", "Vị trí không còn tồn tại, vui lòng tải lại trang")
  if (input.workLocationId && !(await tx.workLocation.count({ where: { id: input.workLocationId } }))) throw new FieldError("workLocationId", "Nơi làm việc không còn tồn tại")
  if (input.startDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) throw new FieldError("startDate", "Ngày vào làm không hợp lệ")
  if (input.managerId) {
    if (input.managerId === input.userId) throw new FieldError("managerId", "Không chọn chính người này làm quản lý")
    if (!(await tx.user.count({ where: { id: input.managerId } }))) throw new FieldError("managerId", "Không tìm thấy quản lý")
    await assertNoCycle(tx, input.userId, input.managerId)
  }

  const existing = input.id ? await tx.employeeAssignment.findUnique({ where: { id: input.id } }) : null
  if (input.id && (!existing || existing.userId !== input.userId)) throw new AppError("NOT_FOUND", "Không tìm thấy phân công")
  const others = await tx.employeeAssignment.count({ where: { userId: input.userId, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  // Phân công duy nhất luôn là chính; bỏ cờ chính ở phân công đang chính mà còn phân công khác → không cho (phải chọn chính ở cái khác)
  const isPrimary = others === 0 ? true : input.isPrimary
  if (existing?.isPrimary && !isPrimary) throw new FieldError("isPrimary", "Chọn phân công chính khác trước (đánh dấu \"Phân công chính\" ở phân công đó)")
  if (isPrimary) await tx.employeeAssignment.updateMany({ where: { userId: input.userId, isPrimary: true, ...(input.id ? { NOT: { id: input.id } } : {}) }, data: { isPrimary: false } })

  const data = {
    companyId: input.companyId, departmentId: input.departmentId, positionId: input.positionId, managerId: input.managerId,
    workLocationId: input.workLocationId, employmentType: input.employmentType, startDate: input.startDate ? toDate(input.startDate) : null, isPrimary,
  }
  let row
  try {
    row = existing
      ? await tx.employeeAssignment.update({ where: { id: existing.id }, data })
      : await tx.employeeAssignment.create({ data: { userId: input.userId, ...data } })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new FieldError("positionId", "Người này đã có phân công này (cùng công ty, phòng ban, vị trí)")
    if (e instanceof Error && /manager_cycle/.test(e.message)) throw new FieldError("managerId", "Không chọn được: sẽ tạo vòng quản lý")
    throw e
  }
  const snapshot = (a: typeof data & { startDate: Date | null }) => ({ ...a, startDate: toYmd(a.startDate) })
  await writeAudit(tx, {
    actorId: actor.id, action: existing ? "assignment.update" : "assignment.create", targetType: "employee_assignment", targetId: row.id,
    ...(existing ? { before: snapshot(existing) } : {}), after: { userId: input.userId, ...snapshot(data) },
  })
  return { id: row.id }
}

/** API-078 deleteAssignment — xoá một phân công; xoá phân công chính thì phân công cũ nhất còn lại thành chính. */
export async function deleteAssignment(tx: Tx, actor: Actor, id: string) {
  const row = await tx.employeeAssignment.findUnique({ where: { id } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy phân công")
  assertNotSelf(actor, row.userId)
  await lockUser(tx, row.userId)
  const onboarded = await isOnboarded(tx, row.userId)
  const others = await tx.employeeAssignment.findMany({ where: { userId: row.userId, NOT: { id } }, orderBy: { createdAt: "asc" }, select: { id: true } })
  if (onboarded && others.length === 0) throw new AppError("CONFLICT", "Nhân viên đã onboarding phải còn ít nhất một phân công")
  await tx.employeeAssignment.delete({ where: { id } })
  if (row.isPrimary && others[0]) await tx.employeeAssignment.update({ where: { id: others[0].id }, data: { isPrimary: true } })
  await writeAudit(tx, {
    actorId: actor.id, action: "assignment.delete", targetType: "employee_assignment", targetId: id,
    before: { userId: row.userId, companyId: row.companyId, departmentId: row.departmentId, positionId: row.positionId, managerId: row.managerId, isPrimary: row.isPrimary },
  })
}

// ===== Danh mục tổ chức (SCR-025) =====

const catalogName = (raw: string, what: string, max = 100) => {
  const name = raw.trim().replace(/\s+/g, " ")
  if (!name) throw new FieldError("name", `Vui lòng nhập tên ${what}`)
  if (name.length > max) throw new FieldError("name", `Tên ${what} tối đa ${max} ký tự`)
  return name
}

/** Cây không vòng: đi ngược từ cha mới lên gốc, gặp lại chính nó là vòng. */
async function assertTreeParent(find: (id: string) => Promise<{ parentId: string | null } | null>, id: string | undefined, parentId: string | null, what: string) {
  if (!parentId || !id) return
  let cur: string | null = parentId
  for (let i = 0; cur && i < 100; i++) {
    if (cur === id) throw new FieldError("parentId", `Không chọn được: ${what} cha đang là ${what} con của nó`)
    cur = (await find(cur))?.parentId ?? null
  }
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

/** API-060 deletePosition — chỉ xoá khi không còn phân công nào giữ vị trí này (FK RESTRICT chặn lần cuối). */
export async function deletePosition(tx: Tx, actor: Actor, id: string) {
  const row = await tx.position.findUnique({ where: { id }, select: { name: true, _count: { select: { assignments: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy vị trí")
  if (row._count.assignments > 0) throw new AppError("CONFLICT", `Còn ${row._count.assignments} phân công giữ vị trí "${row.name}" — đổi vị trí cho họ trước`)
  await tx.position.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "position.delete", targetType: "position", targetId: id, before: { name: row.name } })
}

/** API-061 upsertCompany — thêm / sửa công ty và công ty mẹ (không vòng). */
export async function upsertCompany(tx: Tx, actor: Actor, input: { id?: string; name: string; parentId?: string | null }) {
  const name = catalogName(input.name, "công ty")
  const parentId = input.parentId ?? null
  const dup = await tx.company.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  if (dup) throw new FieldError("name", "Đã có công ty này")
  if (parentId && !(await tx.company.count({ where: { id: parentId } }))) throw new FieldError("parentId", "Không tìm thấy công ty mẹ")
  await assertTreeParent((id) => tx.company.findUnique({ where: { id }, select: { parentId: true } }), input.id, parentId, "công ty")
  const old = input.id ? await tx.company.findUnique({ where: { id: input.id } }) : null
  if (input.id && !old) throw new AppError("NOT_FOUND", "Không tìm thấy công ty")
  const row = input.id
    ? await tx.company.update({ where: { id: input.id }, data: { name, parentId } })
    : await tx.company.create({ data: { name, parentId } })
  await writeAudit(tx, {
    actorId: actor.id, action: "company.upsert", targetType: "company", targetId: row.id,
    ...(old ? { before: { name: old.name, parentId: old.parentId } } : {}), after: { name, parentId },
  })
  return row
}

/** API-062 deleteCompany — chỉ khi không còn phân công, phòng ban, công ty con. */
export async function deleteCompany(tx: Tx, actor: Actor, id: string) {
  const row = await tx.company.findUnique({ where: { id }, select: { name: true, _count: { select: { assignments: true, departments: true, children: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy công ty")
  const c = row._count
  if (c.assignments || c.departments || c.children) {
    throw new AppError("CONFLICT", `"${row.name}" còn ${c.assignments} phân công, ${c.departments} phòng ban, ${c.children} công ty con — chuyển / xoá trước`)
  }
  await tx.company.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "company.delete", targetType: "company", targetId: id, before: { name: row.name } })
}

/**
 * API-063 upsertDepartment — thêm / sửa phòng ban hoặc bộ phận (phòng ban con: chọn phòng ban cha cùng công ty). Tên không trùng trong
 * công ty, trưởng phòng không bắt buộc. Không đổi công ty khi đã có người / có bộ phận con.
 */
export async function upsertDepartment(
  tx: Tx, actor: Actor, input: { id?: string; companyId: string; name: string; headId: string | null; parentId?: string | null },
) {
  const name = catalogName(input.name, "phòng ban")
  const parentId = input.parentId ?? null
  if (!(await tx.company.count({ where: { id: input.companyId } }))) throw new FieldError("companyId", "Vui lòng chọn công ty")
  if (input.headId && !(await tx.user.count({ where: { id: input.headId } }))) throw new FieldError("headId", "Không tìm thấy trưởng phòng")
  if (parentId && !(await tx.department.count({ where: { id: parentId, companyId: input.companyId } }))) {
    throw new FieldError("parentId", "Phòng ban cha phải cùng công ty")
  }
  await assertTreeParent((id) => tx.department.findUnique({ where: { id }, select: { parentId: true } }), input.id, parentId, "phòng ban")
  const dup = await tx.department.findFirst({
    where: { companyId: input.companyId, name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) },
  })
  if (dup) throw new FieldError("name", "Công ty này đã có phòng ban cùng tên")
  const data = { companyId: input.companyId, name, headId: input.headId, parentId }
  if (input.id) {
    const old = await tx.department.findUnique({
      where: { id: input.id }, select: { companyId: true, name: true, headId: true, parentId: true, _count: { select: { assignments: true, children: true } } },
    })
    if (!old) throw new AppError("NOT_FOUND", "Không tìm thấy phòng ban")
    if (old.companyId !== input.companyId && (old._count.assignments || old._count.children)) {
      throw new FieldError("companyId", "Phòng ban đang có nhân viên / bộ phận — không đổi công ty được")
    }
    const row = await tx.department.update({ where: { id: input.id }, data })
    const prev = { companyId: old.companyId, name: old.name, headId: old.headId, parentId: old.parentId }
    await writeAudit(tx, { actorId: actor.id, action: "department.upsert", targetType: "department", targetId: row.id, before: prev, after: data })
    return row
  }
  const row = await tx.department.create({ data })
  await writeAudit(tx, { actorId: actor.id, action: "department.upsert", targetType: "department", targetId: row.id, after: data })
  return row
}

/** API-064 deleteDepartment — chỉ khi không còn phân công, không còn bộ phận con. */
export async function deleteDepartment(tx: Tx, actor: Actor, id: string) {
  const row = await tx.department.findUnique({ where: { id }, select: { name: true, _count: { select: { assignments: true, children: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy phòng ban")
  if (row._count.assignments || row._count.children) {
    throw new AppError("CONFLICT", `"${row.name}" còn ${row._count.assignments} phân công, ${row._count.children} bộ phận — chuyển / xoá trước`)
  }
  await tx.department.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "department.delete", targetType: "department", targetId: id, before: { name: row.name } })
}

/** Nơi làm việc — thêm / sửa (tên không trùng). */
export async function upsertWorkLocation(tx: Tx, actor: Actor, input: { id?: string; name: string; address: string | null }) {
  const name = catalogName(input.name, "nơi làm việc", 150)
  const address = input.address?.trim() || null
  const dup = await tx.workLocation.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  if (dup) throw new FieldError("name", "Đã có nơi làm việc này")
  const old = input.id ? await tx.workLocation.findUnique({ where: { id: input.id } }) : null
  if (input.id && !old) throw new AppError("NOT_FOUND", "Không tìm thấy nơi làm việc")
  const row = old
    ? await tx.workLocation.update({ where: { id: old.id }, data: { name, address } })
    : await tx.workLocation.create({ data: { name, address } })
  await writeAudit(tx, {
    actorId: actor.id, action: "work_location.upsert", targetType: "work_location", targetId: row.id,
    ...(old ? { before: { name: old.name, address: old.address } } : {}), after: { name, address },
  })
  return row
}

export async function deleteWorkLocation(tx: Tx, actor: Actor, id: string) {
  const row = await tx.workLocation.findUnique({ where: { id }, select: { name: true, _count: { select: { assignments: true } } } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy nơi làm việc")
  if (row._count.assignments) throw new AppError("CONFLICT", `Còn ${row._count.assignments} phân công ở "${row.name}" — đổi nơi làm việc cho họ trước`)
  await tx.workLocation.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "work_location.delete", targetType: "work_location", targetId: id, before: { name: row.name } })
}
