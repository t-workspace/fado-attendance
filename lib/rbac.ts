import { AppError } from "@/lib/errors"
import type { Permission } from "@/lib/permissions"

/**
 * SYSTEM_DESIGN.md §3.2 — RBAC user → role → permission (ADR-019). Vai trò lưu ở bảng `roles`, gán ở `user_roles` (Admin, SCR-018),
 * quyền của vai trò ở `role_permissions` (Admin, SCR-030). Vai trò ≠ vị trí (`positions` chỉ là chức danh).
 * Hai vai trò ngầm định (`roles.implicit`): EMPLOYEE — mọi người; MANAGER — là quản lý trực tiếp ở ít nhất một phân công của
 * người khác (`employee_assignments.manager_id`; ADR-015).
 */
export const SYSTEM_ROLES = ["EMPLOYEE", "MANAGER", "HR", "BOD", "ADMIN", "SOLACE_STAFF"] as const
export type SystemRole = (typeof SYSTEM_ROLES)[number]
/** Mã vai trò — vai trò hệ thống hoặc vai trò Admin tự tạo */
export type AppRole = SystemRole | (string & {})

/** Nhãn hiển thị của vai trò hệ thống (vai trò tự tạo dùng `roles.name`) */
export const ROLE_LABELS: Record<SystemRole, string> = {
  EMPLOYEE: "Nhân viên",
  MANAGER: "Quản lý trực tiếp",
  HR: "HR",
  BOD: "BOD",
  ADMIN: "Admin hệ thống",
  SOLACE_STAFF: "Nhân viên Solace",
}
export const roleLabel = (code: string, name?: string | null) => name ?? ROLE_LABELS[code as SystemRole] ?? code

export type SessionUser = {
  id: string
  email: string
  fullName: string
  /** Mã vai trò (gồm EMPLOYEE và MANAGER suy ra) */
  roles: AppRole[]
  /** Tên hiển thị theo mã vai trò */
  roleNames: Record<string, string>
  /** Quyền cộng dồn từ mọi vai trò (đọc từ `role_permissions` mỗi request) */
  permissions: Permission[]
  /** Miễn chấm công (BOD, HR bật — ADR-016): ẩn chấm công, thành tích; không tính điểm */
  attendanceExempt?: boolean
  /** Cách đăng nhập của phiên hiện tại */
  authMethod?: "pwd" | "sso"
}

export function hasRole(user: Pick<SessionUser, "roles">, ...roles: AppRole[]) {
  return roles.some((r) => user.roles.includes(r))
}

/** BR-001 — không tự duyệt / điều chỉnh cho chính mình. Gọi trong mọi action có "(trừ của mình)" ở §3.3. */
export function assertNotSelf(actor: Pick<SessionUser, "id">, subjectUserId: string) {
  if (actor.id === subjectUserId) throw new AppError("SELF_ACTION_FORBIDDEN", "Không được tự duyệt cho chính mình")
}
