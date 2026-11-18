import { hasRole, type AppRole, type SessionUser } from "@/lib/rbac"

/**
 * SYSTEM_DESIGN §3.3 — danh sách quyền cố định (ADR-017, phương án A). Mỗi quyền liệt kê các vai trò được có quyền đó;
 * đổi bộ quyền của một vai trò chỉ sửa ở đây. Nhiều người cùng một vai trò, một người nhiều vai trò (cộng dồn quyền).
 * Kiểm ở server bằng `requirePermission()` (lib/auth.ts) / `can()`; menu chỉ ẩn hiện theo cùng bảng này.
 */
export const PERMISSIONS = {
  /** PER-022 — onboarding: công ty, phòng ban, vị trí, manager, mã NV; danh mục tổ chức (FR-048) */
  "employee.manage": ["HR"],
  /** PER-003, PER-004 — duyệt / thu hồi thiết bị, ngoại lệ thiết bị (FR-006, FR-007) */
  "device.review": ["HR"],
  /** PER-008, PER-020 — sự cố, xem / xử lý báo lỗi chấm công (FR-028, FR-029) */
  "incident.manage": ["HR"],
  /** PER-011 — giờ làm việc (FR-011) */
  "schedule.manage": ["HR"],
  /** PER-011 — bảng công kỳ 28 → 27, xuất Excel (FR-036, FR-037); BOD, Admin chỉ xem (Admin mở ngày để gỡ lần chấm nhầm) */
  "timesheet.view": ["HR", "BOD", "ADMIN"],
  /** PER-009, PER-012 — chi tiết ngày công: selfie, ví điểm của người khác (FR-023, FR-019) — chỉ HR (BR-020) */
  "timesheet.detail": ["HR"],
  /** PER-023 — gỡ lần chấm nhầm (BR-006 sửa 18/11/2026, API-067): HR và Admin; Admin vào SCR-016 không xem selfie / ví */
  "attendance.void": ["HR", "ADMIN"],
  /** PER-013 — điều chỉnh điểm tay (FR-019) */
  "points.adjust": ["HR"],
  /** PER-006 — duyệt đơn của nhân viên mình (FR-026, BR-034); MANAGER suy ra từ `manager_id` */
  "request.review": ["MANAGER"],
  /** PER-019 — báo cáo chi phí quà (FR-041) */
  "rewards_report.view": ["HR", "ADMIN", "BOD", "SOLACE_MANAGER"],
  /** PER-015 — ngân sách quà tháng (FR-041) */
  "budget.manage": ["ADMIN"],
  /** PER-014 — gán vai trò (FR-002) */
  "user_roles.manage": ["ADMIN"],
  /** PER-015 — cấu hình: IP văn phòng, lịch, lời chúc, quy tắc điểm, nội quy */
  "settings.manage": ["ADMIN"],
  /** PER-016 — nhật ký thao tác (FR-004) */
  "audit.view": ["ADMIN"],
  /** PER-017 — danh mục món Solace, Còn / Tạm hết (FR-039) */
  "solace.catalog": ["SOLACE_MANAGER"],
  /** PER-018 — quầy: tra, xác nhận phiếu đổi quà (FR-040) */
  "solace.counter": ["SOLACE_MANAGER"],
} as const satisfies Record<string, readonly AppRole[]>

export type Permission = keyof typeof PERMISSIONS

export function can(user: Pick<SessionUser, "roles">, permission: Permission) {
  return hasRole(user, ...PERMISSIONS[permission])
}

/** Các quyền người này có — dùng cho menu (client nhận danh sách, không tự suy ra). */
export const permissionsOf = (user: Pick<SessionUser, "roles">) => (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(user, p))
