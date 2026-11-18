import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError, FieldError } from "@/lib/errors"
import { Prisma } from "@/lib/generated/prisma/client"
import { hashPassword, passwordError } from "@/lib/password"
import { isPermission, PERMISSION_CODES } from "@/lib/permissions"
import { assertNotSelf } from "@/lib/rbac"
import { lockUser, type Tx } from "@/lib/transaction"

/**
 * MOD-00 — tài khoản & RBAC (FR-002, FR-055, FR-056; ADR-018, ADR-019). Tạo tài khoản (HR / Admin — `user.create`), khoá / mở,
 * đặt lại mật khẩu (Admin — `user.manage`), gán vai trò (`user_roles.manage`), vai trò & quyền (`roles.manage`).
 * BR-001: không tự đổi vai trò / khoá / đặt lại mật khẩu của chính mình. Mọi thay đổi ghi nhật ký (FR-004).
 */

type Client = Tx | typeof db
type Actor = { id: string }

export type CreateUserInput = { email: string; fullName: string; employeeCode: string | null; password: string }

/** API-073 createUser — tạo tài khoản đăng nhập bằng email + mật khẩu tạm; HR onboarding (phân công) sau ở SCR-024. */
export async function createUser(tx: Tx, actor: Actor, input: CreateUserInput) {
  const email = input.email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new FieldError("email", "Email không hợp lệ")
  const fullName = input.fullName.trim().replace(/\s+/g, " ")
  if (!fullName) throw new FieldError("fullName", "Vui lòng nhập họ tên")
  if (fullName.length > 100) throw new FieldError("fullName", "Họ tên tối đa 100 ký tự")
  const employeeCode = input.employeeCode?.trim() || null
  if (employeeCode && employeeCode.length > 30) throw new FieldError("employeeCode", "Mã nhân viên tối đa 30 ký tự")
  const err = passwordError(input.password)
  if (err) throw new FieldError("password", err)
  if (await tx.user.count({ where: { email } })) throw new FieldError("email", "Email này đã có tài khoản")
  if (employeeCode && (await tx.user.count({ where: { employeeCode } }))) throw new FieldError("employeeCode", "Mã nhân viên đã có người dùng")
  const passwordHash = await hashPassword(input.password)
  const user = await tx.user.create({ data: { email, fullName, employeeCode, passwordHash }, select: { id: true } })
  await writeAudit(tx, { actorId: actor.id, action: "user.create", targetType: "user", targetId: user.id, after: { email, fullName, employeeCode } })
  return user
}

/** API-074 resetPassword — Admin đặt mật khẩu mới; mọi phiên / token cũ của người đó hết hiệu lực (token_version + 1). */
export async function resetPassword(tx: Tx, actor: Actor, input: { userId: string; password: string }) {
  assertNotSelf(actor, input.userId)
  const err = passwordError(input.password)
  if (err) throw new FieldError("password", err)
  await lockUser(tx, input.userId)
  const passwordHash = await hashPassword(input.password)
  await tx.user.update({
    where: { id: input.userId },
    data: { passwordHash, tokenVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null },
  })
  await writeAudit(tx, { actorId: actor.id, action: "user.password.reset", targetType: "user", targetId: input.userId })
}

/** API-075 setUserDisabled — khoá / mở tài khoản. Khoá: token cũ bị từ chối ngay (token_version + 1). */
export async function setUserDisabled(tx: Tx, actor: Actor, input: { userId: string; disabled: boolean }) {
  assertNotSelf(actor, input.userId)
  await lockUser(tx, input.userId)
  const before = await tx.user.findUnique({ where: { id: input.userId }, select: { disabledAt: true } })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng")
  if (!!before.disabledAt === input.disabled) return
  await tx.user.update({
    where: { id: input.userId },
    data: input.disabled ? { disabledAt: new Date(), tokenVersion: { increment: 1 } } : { disabledAt: null, failedLoginCount: 0, lockedUntil: null },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: input.disabled ? "user.disable" : "user.enable", targetType: "user", targetId: input.userId,
    before: { disabled: !!before.disabledAt }, after: { disabled: input.disabled },
  })
}

/** API-003 setUserRoles — gán đúng danh sách vai trò (không gồm vai trò ngầm định). Gán BOD → trigger bật miễn chấm công. */
export async function setUserRoles(tx: Tx, actor: Actor, input: { userId: string; roleIds: string[] }) {
  assertNotSelf(actor, input.userId)
  await lockUser(tx, input.userId)
  const target = await tx.user.findUnique({ where: { id: input.userId }, select: { roles: { select: { role: { select: { id: true, code: true } } } } } })
  if (!target) throw new AppError("NOT_FOUND", "Không tìm thấy người dùng")
  const roles = await tx.role.findMany({ where: { id: { in: input.roleIds } }, select: { id: true, code: true, implicit: true } })
  if (roles.length !== new Set(input.roleIds).size || roles.some((r) => r.implicit)) throw new AppError("VALIDATION_ERROR", "Vai trò không hợp lệ")
  const before = target.roles.map((r) => r.role.code).sort()
  const after = roles.map((r) => r.code).sort()
  if (before.join() === after.join()) return { roles: after }
  await tx.userRole.deleteMany({ where: { userId: input.userId, roleId: { notIn: input.roleIds } } })
  await tx.userRole.createMany({ data: roles.map((r) => ({ userId: input.userId, roleId: r.id, grantedById: actor.id })), skipDuplicates: true })
  await writeAudit(tx, { actorId: actor.id, action: "user.roles", targetType: "user", targetId: input.userId, before: { roles: before }, after: { roles: after } })
  return { roles: after }
}

/** SCR-018 — người dùng kèm vai trò, trạng thái tài khoản. */
export function listAccounts(client: Client) {
  return client.user.findMany({
    orderBy: { fullName: "asc" },
    select: {
      id: true, email: true, fullName: true, employeeCode: true, disabledAt: true, lockedUntil: true, lastLoginAt: true,
      passwordHash: true, ssoSubject: true,
      roles: { select: { role: { select: { id: true, code: true, name: true } } } },
    },
  }).then((rows) => rows.map(({ passwordHash, ssoSubject, ...u }) => ({ ...u, hasPassword: !!passwordHash, hasSso: !!ssoSubject })))
}
export type AccountRow = Awaited<ReturnType<typeof listAccounts>>[number]

/** SCR-030 — vai trò kèm quyền, số người. */
export async function listRoles(client: Client) {
  const [roles, permissions] = await Promise.all([
    client.role.findMany({
      orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
      select: {
        id: true, code: true, name: true, description: true, isSystem: true, implicit: true,
        permissions: { select: { permissionCode: true } }, _count: { select: { users: true } },
      },
    }),
    client.permission.findMany({ orderBy: { sortOrder: "asc" }, select: { code: true, name: true, groupName: true } }),
  ])
  return {
    roles: roles.map(({ permissions: p, _count, ...r }) => ({ ...r, permissions: p.map((x) => x.permissionCode), userCount: _count.users })),
    permissions: permissions.filter((p) => isPermission(p.code)),
  }
}
export type RoleCatalog = Awaited<ReturnType<typeof listRoles>>

/**
 * API-076 saveRole — Admin tạo / sửa vai trò (tên, mô tả, quyền). Vai trò hệ thống không đổi mã; vai trò ADMIN luôn giữ
 * `roles.manage` và `user_roles.manage` (không tự khoá mình khỏi hệ thống).
 */
export async function saveRole(
  tx: Tx, actor: Actor, input: { id?: string; code?: string; name: string; description: string | null; permissions: string[] },
) {
  const name = input.name.trim().replace(/\s+/g, " ")
  if (!name || name.length > 60) throw new FieldError("name", "Tên vai trò 1–60 ký tự")
  const perms = [...new Set(input.permissions)]
  if (perms.some((p) => !isPermission(p))) throw new AppError("VALIDATION_ERROR", "Quyền không hợp lệ")
  const description = input.description?.trim() || null
  const existing = input.id ? await tx.role.findUnique({ where: { id: input.id }, include: { permissions: true } }) : null
  if (input.id && !existing) throw new AppError("NOT_FOUND", "Không tìm thấy vai trò")
  if (existing?.code === "ADMIN" && !(["roles.manage", "user_roles.manage"] as const).every((p) => perms.includes(p))) {
    throw new AppError("VALIDATION_ERROR", "Vai trò Admin phải giữ quyền \"Vai trò & quyền\" và \"Gán vai trò\" — tránh không ai quản trị được")
  }
  let roleId: string
  if (existing) {
    await tx.role.update({ where: { id: existing.id }, data: { name, description } })
    roleId = existing.id
  } else {
    const code = (input.code ?? "").trim().toUpperCase()
    if (!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)) throw new FieldError("code", "Mã vai trò: chữ in hoa, số, gạch dưới (VD: KE_TOAN)")
    try {
      roleId = (await tx.role.create({ data: { code, name, description } })).id
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new FieldError("code", "Đã có vai trò mã này")
      throw e
    }
  }
  await tx.rolePermission.deleteMany({ where: { roleId, permissionCode: { notIn: perms } } })
  await tx.rolePermission.createMany({ data: perms.map((permissionCode) => ({ roleId, permissionCode })), skipDuplicates: true })
  const before = existing ? { name: existing.name, permissions: existing.permissions.map((p) => p.permissionCode).sort() } : undefined
  await writeAudit(tx, {
    actorId: actor.id, action: existing ? "role.update" : "role.create", targetType: "role", targetId: roleId,
    ...(before ? { before } : {}), after: { name, permissions: perms.sort() },
  })
  return { id: roleId }
}

/** API-077 deleteRole — chỉ vai trò tự tạo, không còn ai giữ. */
export async function deleteRole(tx: Tx, actor: Actor, id: string) {
  const role = await tx.role.findUnique({ where: { id }, select: { code: true, name: true, isSystem: true, _count: { select: { users: true } } } })
  if (!role) throw new AppError("NOT_FOUND", "Không tìm thấy vai trò")
  if (role.isSystem) throw new AppError("CONFLICT", "Không xoá vai trò hệ thống")
  if (role._count.users) throw new AppError("CONFLICT", `Còn ${role._count.users} người giữ vai trò "${role.name}" — gỡ trước`)
  await tx.role.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "role.delete", targetType: "role", targetId: id, before: { code: role.code, name: role.name } })
}

export { PERMISSION_CODES }
