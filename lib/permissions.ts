import type { SessionUser } from "@/lib/rbac"

/**
 * SYSTEM_DESIGN §3.3 — RBAC user → role → permission (ADR-019, thay ADR-017 phương án A từ 18/11/2026).
 * Danh mục quyền cố định ở đây (code dùng để kiểm), nạp vào bảng `permissions` bằng migration; vai trò nào có quyền nào lưu ở
 * `role_permissions` — Admin sửa ở SCR-030 (`roles.manage`), có hiệu lực ở request kế tiếp. Một người nhiều vai trò → cộng dồn quyền.
 * Kiểm ở server bằng `requirePermission()` (lib/auth.ts) / `can()`; menu chỉ ẩn hiện theo cùng danh sách.
 */
export const PERMISSIONS = {
  /** PER-006 — duyệt đơn của nhân viên mình (FR-026, BR-034); vai trò MANAGER suy ra từ phân công */
  "request.review": { name: "Duyệt đơn của nhân viên mình", group: "Quản lý" },
  /** PER-022 — hồ sơ, phân công (công ty, phòng ban, vị trí, quản lý), miễn chấm công; danh mục tổ chức (FR-048, FR-057) */
  "employee.manage": { name: "Hồ sơ, phân công nhân viên; danh mục tổ chức", group: "Nhân sự" },
  /** PER-025 — tạo tài khoản người dùng (FR-055; onboarding đầy đủ làm sau) */
  "user.create": { name: "Tạo tài khoản người dùng", group: "Nhân sự" },
  /** PER-003, PER-004 — duyệt / thu hồi thiết bị, ngoại lệ thiết bị (FR-006, FR-007) */
  "device.review": { name: "Duyệt thiết bị, ngoại lệ thiết bị", group: "Nhân sự" },
  /** PER-008, PER-020 — sự cố, xem / xử lý báo lỗi chấm công (FR-028, FR-029) */
  "incident.manage": { name: "Sự cố, báo lỗi chấm công", group: "Nhân sự" },
  /** PER-011 — giờ làm việc (FR-011) */
  "schedule.manage": { name: "Giờ làm việc", group: "Nhân sự" },
  /** PER-015 (tách 18/11) — lịch nghỉ lễ, nội quy, lời chúc (FR-012, FR-024, FR-013) */
  "attendance_settings.manage": { name: "Lịch nghỉ lễ, nội quy, lời chúc", group: "Nhân sự" },
  /** PER-023 — gỡ lần chấm nhầm (BR-006, API-067) */
  "attendance.void": { name: "Gỡ lần chấm nhầm", group: "Nhân sự" },
  /** PER-011 — bảng công kỳ 28 → 27, xuất Excel (FR-036, FR-037) */
  "timesheet.view": { name: "Xem bảng công, xuất Excel", group: "Báo cáo" },
  /** PER-009, PER-012 — chi tiết ngày công: selfie, ví điểm của người khác (FR-023, FR-019, BR-020) */
  "timesheet.detail": { name: "Chi tiết ngày công: selfie, ví điểm người khác", group: "Báo cáo" },
  /** PER-019 — báo cáo chi phí quà (FR-041) */
  "rewards_report.view": { name: "Báo cáo chi phí quà", group: "Báo cáo" },
  /** PER-013 — điều chỉnh điểm tay (FR-019) */
  "points.adjust": { name: "Điều chỉnh điểm tay", group: "Điểm thưởng" },
  /** PER-024 — quy tắc điểm: hộp quà random, chuỗi, hạng; ngân sách quà (FR-020, FR-041 — HR, PO 18/11/2026) */
  "reward_rules.manage": { name: "Cấu hình điểm (hộp quà ngẫu nhiên, chuỗi, hạng), ngân sách quà", group: "Điểm thưởng" },
  /** PER-017 — danh mục món Solace, Còn / Tạm hết (FR-039) */
  "solace.catalog": { name: "Danh mục món Solace, còn / tạm hết", group: "Solace" },
  /** PER-018 — quầy: tra, xác nhận phiếu đổi quà (FR-040) */
  "solace.counter": { name: "Xác nhận phiếu đổi quà", group: "Solace" },
  /** PER-015 (tách 18/11) — Wi-Fi / IP văn phòng (FR-010) — Admin */
  "network.manage": { name: "Wi-Fi / IP văn phòng", group: "Hệ thống" },
  /** PER-026 — khoá / mở tài khoản, đặt lại mật khẩu (FR-055) */
  "user.manage": { name: "Khoá / mở tài khoản, đặt lại mật khẩu", group: "Hệ thống" },
  /** PER-014 — gán vai trò (FR-002) */
  "user_roles.manage": { name: "Gán vai trò cho người dùng", group: "Hệ thống" },
  /** PER-027 — vai trò & quyền (FR-056) */
  "roles.manage": { name: "Vai trò & quyền", group: "Hệ thống" },
  /** PER-016 — nhật ký thao tác (FR-004) */
  "audit.view": { name: "Nhật ký thao tác", group: "Hệ thống" },
} as const satisfies Record<string, { name: string; group: string }>

export type Permission = keyof typeof PERMISSIONS
export const PERMISSION_CODES = Object.keys(PERMISSIONS) as Permission[]
export const isPermission = (code: string): code is Permission => code in PERMISSIONS

/**
 * Bộ quyền mặc định của vai trò hệ thống — đúng như migration `auth_rbac_org_assignments` nạp (tests/rbac.test.ts đối chiếu).
 * PO 18/11/2026: Admin chỉ Wi-Fi văn phòng, người dùng, vai trò (+ nhật ký); HR quản lý nhân sự và cấu hình điểm, ngân sách;
 * SOLACE_STAFF phục vụ nước, xác nhận đổi nước bằng điểm; BOD xem báo cáo.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  EMPLOYEE: [],
  MANAGER: ["request.review"],
  HR: [
    "employee.manage", "user.create", "device.review", "incident.manage", "schedule.manage", "attendance_settings.manage", "attendance.void",
    "timesheet.view", "timesheet.detail", "rewards_report.view", "points.adjust", "reward_rules.manage",
  ],
  BOD: ["timesheet.view", "rewards_report.view"],
  ADMIN: ["network.manage", "user.create", "user.manage", "user_roles.manage", "roles.manage", "audit.view"],
  SOLACE_STAFF: ["solace.catalog", "solace.counter"],
}

export function can(user: Pick<SessionUser, "permissions">, permission: Permission) {
  return user.permissions.includes(permission)
}

/** Các quyền người này có — dùng cho menu (client nhận danh sách, không tự suy ra). */
export const permissionsOf = (user: Pick<SessionUser, "permissions">) => PERMISSION_CODES.filter((p) => user.permissions.includes(p))
