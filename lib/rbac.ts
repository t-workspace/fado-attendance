import { AppError } from "@/lib/errors"

/** SYSTEM_DESIGN.md §3.2 — mọi người dùng có EMPLOYEE (ngầm định); các vai trò khác lưu ở user_roles. */
export const ROLES = ["EMPLOYEE", "HR", "ADMIN", "SOLACE_STAFF"] as const
export type AppRole = (typeof ROLES)[number]

/** Nhãn hiển thị đúng chữ BRD 2.1.1 */
export const ROLE_LABELS: Record<AppRole, string> = {
  EMPLOYEE: "Nhân viên",
  HR: "HR",
  ADMIN: "Admin hệ thống",
  SOLACE_STAFF: "Nhân viên quầy Solace",
}

export const BACK_OFFICE_ROLES: AppRole[] = ["HR", "ADMIN", "SOLACE_STAFF"]

export type SessionUser = { id: string; email: string; fullName: string; roles: AppRole[] }

export function hasRole(user: Pick<SessionUser, "roles">, ...roles: AppRole[]) {
  return roles.some((r) => user.roles.includes(r))
}

/** BR-001 — không tự duyệt / chấm hộ / điều chỉnh cho chính mình. Gọi trong mọi action có "(trừ của mình)" ở §3.3. */
export function assertNotSelf(actor: Pick<SessionUser, "id">, subjectUserId: string) {
  if (actor.id === subjectUserId) throw new AppError("SELF_ACTION_FORBIDDEN", "Không được tự duyệt cho chính mình")
}

/**
 * BR-032 — phạm vi dữ liệu (§3.4). Trong hạn chỉ có Owner và Global; Department (MANAGER) sau hạn.
 * `global` = vai trò được xem toàn bộ cho tài nguyên đó (VD HR với dữ liệu công).
 */
export function scopeWhere(user: Pick<SessionUser, "id" | "roles">, globalRoles: AppRole[]): { userId?: string } {
  return hasRole(user, ...globalRoles) ? {} : { userId: user.id }
}
