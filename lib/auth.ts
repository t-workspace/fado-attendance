import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { ensureMonthClosed } from "@/features/rewards/tier"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import type { Role } from "@/lib/generated/prisma/client"
import { can, type Permission } from "@/lib/permissions"
import { hasRole, type AppRole, type SessionUser } from "@/lib/rbac"
import { readSessionUserId } from "@/lib/session"

/** Người dùng hiện tại (đọc lại từ database mỗi request — vai trò đổi có hiệu lực ngay). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const uid = await readSessionUserId()
  if (!uid) return null
  const user = await db.user.findUnique({ where: { id: uid }, include: { roles: true, _count: { select: { reports: true } } } })
  if (!user) return null
  // FR-018 — chốt tháng ở yêu cầu đầu tiên sau khi hết tháng (UC-006); lỗi không chặn trang, yêu cầu sau thử lại
  await ensureMonthClosed().catch((e) => console.error("[FR-018] chốt tháng thất bại", e))
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    attendanceExempt: user.attendanceExempt,
    // MANAGER suy ra từ tuyến báo cáo (ADR-015): HR gán / gỡ quản lý có hiệu lực ngay ở request kế tiếp
    roles: ["EMPLOYEE", ...user.roles.map((r) => r.role as AppRole), ...(user._count.reports > 0 ? (["MANAGER"] as const) : [])],
  }
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  return user
}

/** Chặn ở server (ẩn nút chỉ là phụ) — SYSTEM_DESIGN §5.5. Ưu tiên `requirePermission`; giữ cho khu theo vai trò (layout). */
export async function requireRole(...roles: AppRole[]) {
  const user = await requireUser()
  if (!hasRole(user, ...roles)) redirect("/forbidden")
  return user
}

/** Kiểm theo quyền (lib/permissions.ts — ADR-017). Thiếu quyền → trang 403. */
export async function requirePermission(permission: Permission) {
  const user = await requireUser()
  if (!can(user, permission)) redirect("/forbidden")
  return user
}

/** Vai trò cấp khi đăng nhập theo danh sách email trong .env (bootstrap, chỉ thêm, không gỡ). */
export function bootstrapRolesFor(email: string): Role[] {
  const e = email.toLowerCase()
  const roles: Role[] = []
  if (env.ADMIN_EMAILS.includes(e)) roles.push("ADMIN")
  if (env.HR_EMAILS.includes(e)) roles.push("HR")
  if (env.SOLACE_EMAILS.includes(e)) roles.push("SOLACE_MANAGER")
  return roles
}

/** Upsert người dùng sau khi Fado SSO xác thực (FR-001, A-44). */
export async function upsertSsoUser(input: { sub: string; email: string; name?: string | null }) {
  const email = input.email.toLowerCase()
  const fullName = input.name?.trim() || email.split("@")[0]!
  const user = await db.user.upsert({
    where: { ssoSubject: input.sub },
    update: { email, fullName },
    create: { ssoSubject: input.sub, email, fullName },
  })
  const roles = bootstrapRolesFor(email)
  if (roles.length) {
    await db.userRole.createMany({ data: roles.map((role) => ({ userId: user.id, role })), skipDuplicates: true })
  }
  return user
}
