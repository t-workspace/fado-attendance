import { AppError } from "@/lib/errors"

/**
 * SYSTEM_DESIGN.md §3.2 — vai trò = nhóm quyền (khác vị trí `positions`, chỉ là chức danh). Quyền của từng vai trò: lib/permissions.ts.
 * EMPLOYEE (Nhân viên — User) ngầm định cho mọi người; HR, BOD, ADMIN, SOLACE_MANAGER lưu ở user_roles (Admin gán, SCR-018;
 * nhiều người cùng một vai trò); MANAGER suy ra — có ít nhất một người nhận mình là manager (`users.manager_id`; ADR-015).
 */
export const ROLES = ["EMPLOYEE", "HR", "BOD", "ADMIN", "SOLACE_MANAGER", "MANAGER"] as const
export type AppRole = (typeof ROLES)[number]

/** Vai trò Admin gán ở SCR-018 (EMPLOYEE ngầm định, MANAGER suy ra) — khớp enum `Role` của Prisma. */
export const ASSIGNABLE_ROLES = ["HR", "BOD", "ADMIN", "SOLACE_MANAGER"] as const satisfies readonly AppRole[]

/** Nhãn hiển thị đúng chữ BRD 2.1.1 */
export const ROLE_LABELS: Record<AppRole, string> = {
  EMPLOYEE: "Nhân viên",
  HR: "HR",
  BOD: "BOD",
  ADMIN: "Admin hệ thống",
  SOLACE_MANAGER: "Quản lý Solace",
  MANAGER: "Manager",
}

/** Mô tả ngắn cho SCR-018 */
export const ROLE_HINTS: Record<(typeof ASSIGNABLE_ROLES)[number], string> = {
  HR: "Onboarding, thiết bị, sự cố, giờ làm, bảng công, điều chỉnh điểm",
  BOD: "Xem bảng công, báo cáo chi phí quà (miễn chấm công do HR bật ở hồ sơ nhân viên)",
  ADMIN: "Vai trò, cấu hình, nhật ký, ngân sách quà",
  SOLACE_MANAGER: "Danh mục món, Còn / Tạm hết, xác nhận phiếu đổi quà",
}

/** Có khu quản lý (sidebar) — mọi vai trò trừ Nhân viên thường. */
export const BACK_OFFICE_ROLES: AppRole[] = ["HR", "BOD", "ADMIN", "SOLACE_MANAGER", "MANAGER"]

export type SessionUser = {
  id: string
  email: string
  fullName: string
  roles: AppRole[]
  /** Miễn chấm công (HR bật — ADR-016 sửa 18/11/2026): ẩn chấm công, thành tích; không tính điểm */
  attendanceExempt?: boolean
}

export function hasRole(user: Pick<SessionUser, "roles">, ...roles: AppRole[]) {
  return roles.some((r) => user.roles.includes(r))
}

/** BR-001 — không tự duyệt / điều chỉnh cho chính mình. Gọi trong mọi action có "(trừ của mình)" ở §3.3. */
export function assertNotSelf(actor: Pick<SessionUser, "id">, subjectUserId: string) {
  if (actor.id === subjectUserId) throw new AppError("SELF_ACTION_FORBIDDEN", "Không được tự duyệt cho chính mình")
}

/**
 * BR-032 — phạm vi dữ liệu (§3.4): Owner và Global. Phạm vi Team (MANAGER — đơn của người mình quản lý) lọc theo
 * `users.manager_id` trong `features/requests` (BR-034).
 * `global` = vai trò được xem toàn bộ cho tài nguyên đó (VD HR với dữ liệu công).
 */
export function scopeWhere(user: Pick<SessionUser, "id" | "roles">, globalRoles: AppRole[]): { userId?: string } {
  return hasRole(user, ...globalRoles) ? {} : { userId: user.id }
}
