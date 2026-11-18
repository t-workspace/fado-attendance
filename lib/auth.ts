import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { ensureMonthClosed } from "@/features/rewards/tier"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { can, isPermission, type Permission } from "@/lib/permissions"
import { hasRole, type AppRole, type SessionUser } from "@/lib/rbac"
import { readAccessClaims } from "@/lib/session"

/** Vai trò ngầm định (EMPLOYEE, MANAGER) kèm quyền — đọc một lần mỗi request. */
const implicitRoles = cache(() =>
  db.role.findMany({ where: { implicit: true }, select: { code: true, name: true, permissions: { select: { permissionCode: true } } } }),
)

/**
 * Người dùng hiện tại (ADR-018, ADR-019): xác thực access token (cookie hoặc Bearer) → đọc lại người dùng, vai trò, quyền từ database
 * mỗi request (đổi vai trò / quyền có hiệu lực ngay). Token bị từ chối khi tài khoản bị khoá hoặc `token_version` đã tăng
 * (đổi mật khẩu, Admin đặt lại mật khẩu / khoá).
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const claims = await readAccessClaims()
  if (!claims) return null
  const user = await db.user.findUnique({
    where: { id: claims.userId },
    select: {
      id: true, email: true, fullName: true, attendanceExempt: true, tokenVersion: true, disabledAt: true,
      roles: { select: { role: { select: { code: true, name: true, permissions: { select: { permissionCode: true } } } } } },
      _count: { select: { managedAssignments: true } },
    },
  })
  if (!user || user.disabledAt || user.tokenVersion !== claims.tokenVersion) return null
  // FR-018 — chốt tháng ở yêu cầu đầu tiên sau khi hết tháng (UC-006); lỗi không chặn trang, yêu cầu sau thử lại
  await ensureMonthClosed().catch((e) => console.error("[FR-018] chốt tháng thất bại", e))

  const implicit = await implicitRoles()
  // MANAGER suy ra từ phân công (ADR-015, ADR-020): HR gán / gỡ quản lý có hiệu lực ngay ở request kế tiếp
  const auto = implicit.filter((r) => r.code === "EMPLOYEE" || (r.code === "MANAGER" && user._count.managedAssignments > 0))
  const roles = [...auto, ...user.roles.map((r) => r.role)]
  const permissions = [...new Set(roles.flatMap((r) => r.permissions.map((p) => p.permissionCode)))].filter(isPermission)
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    attendanceExempt: user.attendanceExempt,
    roles: roles.map((r) => r.code as AppRole),
    roleNames: Object.fromEntries(roles.map((r) => [r.code, r.name])),
    permissions,
    authMethod: claims.amr,
  }
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  return user
}

/** Chặn ở server (ẩn nút chỉ là phụ) — SYSTEM_DESIGN §5.5. Ưu tiên `requirePermission`. */
export async function requireRole(...roles: AppRole[]) {
  const user = await requireUser()
  if (!hasRole(user, ...roles)) redirect("/forbidden")
  return user
}

/** Kiểm theo quyền (ADR-019). Thiếu quyền → trang 403. */
export async function requirePermission(permission: Permission) {
  const user = await requireUser()
  if (!can(user, permission)) redirect("/forbidden")
  return user
}

/** Khu quản lý: có ít nhất một quyền (vai trò hệ thống hoặc vai trò Admin tự tạo). */
export async function requireBackOffice() {
  const user = await requireUser()
  if (user.permissions.length === 0) redirect("/forbidden")
  return user
}

/** Vai trò cấp khi đăng nhập SSO lần đầu theo danh sách email trong .env (bootstrap, chỉ thêm, không gỡ). */
export function bootstrapRolesFor(email: string): string[] {
  const e = email.toLowerCase()
  const roles: string[] = []
  if (env.ADMIN_EMAILS.includes(e)) roles.push("ADMIN")
  if (env.HR_EMAILS.includes(e)) roles.push("HR")
  if (env.SOLACE_EMAILS.includes(e)) roles.push("SOLACE_STAFF")
  return roles
}

/**
 * Upsert người dùng sau khi Fado SSO xác thực (FR-001, A-44 — Phase chính thức). Tài khoản đã tạo sẵn (HR / Admin / seed) cùng email
 * được gắn `sso_subject` ở lần đầu, giữ nguyên hồ sơ, phân công, vai trò.
 */
export async function upsertSsoUser(input: { sub: string; email: string; name?: string | null }) {
  const email = input.email.toLowerCase()
  const fullName = input.name?.trim() || email.split("@")[0]!
  const bySub = await db.user.findUnique({ where: { ssoSubject: input.sub } })
  const byEmail = bySub ? null : await db.user.findUnique({ where: { email } })
  const user = bySub
    ? await db.user.update({ where: { id: bySub.id }, data: { email } })
    : byEmail
      ? await db.user.update({ where: { id: byEmail.id }, data: { ssoSubject: input.sub } })
      : await db.user.create({ data: { ssoSubject: input.sub, email, fullName } })
  const codes = bootstrapRolesFor(email)
  if (codes.length) {
    const roles = await db.role.findMany({ where: { code: { in: codes }, implicit: false }, select: { id: true } })
    await db.userRole.createMany({ data: roles.map((r) => ({ userId: user.id, roleId: r.id })), skipDuplicates: true })
  }
  return user
}
