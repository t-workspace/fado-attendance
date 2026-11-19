import type { Permission } from "@/lib/permissions"
import type { AppRole } from "@/lib/rbac"

/** Danh sách màn hình theo STYLE_DESIGN.md §2 (SCR-xxx) và việc làm ra nó trong docs/BACKLOG.md. */
export type Screen = {
  id: string
  title: string
  href: string
  roles: AppRole[]
  uc: string
  fr: string
  task: string
  description: string
}

export const EMPLOYEE_TABS = [
  { href: "/", label: "Chấm công", icon: "clock" },
  { href: "/rewards", label: "Thành tích", icon: "trophy" },
  { href: "/requests", label: "Đơn", icon: "file" },
  { href: "/me", label: "Tôi", icon: "user" },
] as const

export const EMPLOYEE_SCREENS: Record<string, Screen> = {
  rewards: { id: "SCR-006", title: "Thành tích & ví", href: "/rewards", roles: ["EMPLOYEE"], uc: "UC-007", fr: "FR-016 → FR-019", task: "M4-05, M4-06, M5-01", description: "Số dư điểm, lịch sử, 🔥 chuỗi đúng giờ, hạng chuyên cần tháng." },
  pointRules: { id: "SCR-028", title: "Quy tắc tính điểm", href: "/rewards/rules", roles: ["EMPLOYEE"], uc: "UC-007", fr: "FR-014 → FR-018, FR-020, FR-040", task: "M5-08", description: "Hộp quà, dư công, chuỗi, hạng tháng, đổi quà, giới hạn — số liệu theo bộ quy tắc đang áp dụng." },
  honors: { id: "SCR-026", title: "Vinh danh tháng", href: "/rewards/honors", roles: ["EMPLOYEE"], uc: "UC-007", fr: "FR-051", task: "M5-03", description: "Mọi người đạt 💎 Kim cương trong tháng, theo ABC, không xếp hạng; tự ẩn tên được." },
  solace: { id: "SCR-010", title: "Đổi điểm", href: "/rewards/solace", roles: ["EMPLOYEE"], uc: "UC-018", fr: "FR-039, FR-040", task: "M10-01, M10-02, M17-01", description: "Chọn món + số lượng, tạo yêu cầu đổi điểm (Ticket), xem trạng thái và lịch sử." },
  requests: { id: "SCR-008", title: "Đơn của tôi", href: "/requests", roles: ["EMPLOYEE"], uc: "UC-010, UC-015, UC-016", fr: "FR-025, FR-026, FR-033, FR-034", task: "M7-01, M9-01, M9-02, M9-07", description: "Tạo đơn nghỉ phép, làm việc tại nhà (cả ngày / theo buổi), công tác, bù công, làm Chủ nhật / lễ. Xem trạng thái, hủy đơn chờ." },
  work: { id: "SCR-027", title: "Thông tin công việc", href: "/me/work", roles: ["EMPLOYEE"], uc: "UC-023", fr: "FR-048", task: "M13-07", description: "Email, công ty, phòng ban, vị trí, manager, mã NV do HR cập nhật khi onboarding (chỉ xem)." },
  device: { id: "SCR-004", title: "Thiết bị của tôi", href: "/me/device", roles: ["EMPLOYEE"], uc: "UC-002", fr: "FR-005, FR-021", task: "M1-01, M6-02", description: "Đăng ký điện thoại bằng vân tay/FaceID (Passkey), chờ HR duyệt." },
  calendar: { id: "SCR-007", title: "Lịch công của tôi", href: "/me/calendar", roles: ["EMPLOYEE"], uc: "UC-017", fr: "FR-035", task: "M9-03", description: "Lịch tháng có ký hiệu từng ngày, giờ vào/ra." },
  policy: { id: "SCR-005", title: "Quy tắc, nội quy & điều khoản dữ liệu", href: "/policy", roles: ["EMPLOYEE"], uc: "UC-002", fr: "FR-024", task: "M6-01, M12-06", description: "Quy tắc chấm công & tính công (theo giờ HR đặt); đọc và đồng ý nội quy, điều khoản ảnh selfie và Telegram." },
}

/** Màn hình khu quản lý: hiện theo quyền (lib/permissions.ts — ADR-017), không theo tên vai trò. */
export type BackOfficeScreen = Omit<Screen, "roles"> & { permission: Permission }
export type NavGroup = { label: string; items: BackOfficeScreen[] }

/** Nhóm theo việc (không theo vai trò): một người thấy nhóm khi có quyền với ít nhất một màn hình trong nhóm. */
export const BACK_OFFICE_GROUPS: NavGroup[] = [
  {
    label: "Quản lý",
    items: [
      { id: "SCR-012", title: "Đơn chờ duyệt", href: "/team/requests", permission: "request.review", uc: "UC-010, UC-015, UC-016, UC-023", fr: "FR-026, FR-048", task: "M7-01, M9-01, M9-02, M9-07, M13-02", description: "Manager duyệt / từ chối đơn nghỉ phép, làm việc tại nhà, công tác, bù công của nhân viên mình — trước khi chốt công ngày 27." },
    ],
  },
  {
    label: "Nhân sự",
    items: [
      { id: "SCR-024", title: "Nhân viên", href: "/hr/employees", permission: "employee.manage", uc: "UC-023", fr: "FR-048, FR-055", task: "M13-01, M15-04, M15-05", description: "Tạo tài khoản; phân công nhiều công ty / vị trí (công ty, phòng ban, bộ phận, quản lý trực tiếp); miễn chấm công." },
      { id: "SCR-025", title: "Tổ chức", href: "/hr/organization", permission: "employee.manage", uc: "UC-023", fr: "FR-048", task: "M13-04, M15-04", description: "Công ty (công ty mẹ / con), phòng ban & bộ phận (trưởng phòng), vị trí, nơi làm việc." },
      { id: "SCR-011", title: "Thiết bị & ngoại lệ", href: "/hr/devices", permission: "device.review", uc: "UC-002", fr: "FR-006, FR-007", task: "M1-02, M1-03", description: "Duyệt, từ chối, thu hồi thiết bị; bật ngoại lệ thiết bị ≤ 14 ngày." },
      { id: "SCR-014", title: "Sự cố & báo lỗi", href: "/hr/incidents", permission: "incident.manage", uc: "UC-012", fr: "FR-028, FR-029", task: "M7-03, M7-04", description: "Khai báo sự cố, bù công hàng loạt; xem báo lỗi chấm công." },
      { id: "SCR-023", title: "Giờ làm việc", href: "/hr/work-schedule", permission: "schedule.manage", uc: "UC-008", fr: "FR-011, FR-008", task: "M12-02", description: "Khung chấm, giờ vào / về, nghỉ trưa (2 buổi) theo ngày áp dụng." },
      { id: "SCR-031", title: "Lịch, nội quy & lời chúc", href: "/hr/settings", permission: "attendance_settings.manage", uc: "UC-008", fr: "FR-012, FR-013, FR-024", task: "M3-01, M4-02, M6-01, M15-06", description: "Ngày lễ / nghỉ bù / làm bù, nội quy & điều khoản dữ liệu, kho lời chúc." },
    ],
  },
  {
    label: "Điểm thưởng",
    items: [
      { id: "SCR-029", title: "Cấu hình điểm", href: "/hr/reward-rules", permission: "reward_rules.manage", uc: "UC-008", fr: "FR-020", task: "M15-07", description: "Hộp quà ngẫu nhiên (+5 → +100, trúng số hiếm), xem chuỗi, hạng, giới hạn cứng; hiệu lực từ ngày mai." },
    ],
  },
  {
    label: "Báo cáo",
    items: [
      { id: "SCR-015", title: "Bảng công", href: "/hr/timesheet", permission: "timesheet.view", uc: "UC-017", fr: "FR-036, FR-037", task: "M9-04, M9-05, M13-05", description: "Bảng công theo kỳ 28 → 27, lọc công ty / phòng ban, xuất Excel 2 sheet." },
      { id: "SCR-017", title: "Báo cáo chi phí quà", href: "/hr/rewards-report", permission: "rewards_report.view", uc: "UC-018", fr: "FR-041", task: "M10-03", description: "Điểm phát, điểm đã đổi, quy ra tiền, cảnh báo ngân sách." },
    ],
  },
  {
    label: "Solace",
    items: [
      { id: "SCR-021", title: "Danh mục Solace", href: "/solace/catalog", permission: "solace.catalog", uc: "UC-018", fr: "FR-039", task: "M10-01, M13-03", description: "Món, giá, giá điểm, còn / tạm hết." },
      { id: "SCR-032", title: "Quản lý đơn đổi điểm", href: "/solace/tickets", permission: "solace.counter", uc: "UC-018", fr: "FR-040", task: "M17-01", description: "Ticket đổi điểm: chờ xác nhận, đã xác nhận, đã từ chối; xác nhận đã giao hoặc từ chối kèm lý do." },
      { id: "SCR-022", title: "Xác nhận phiếu QR", href: "/solace/counter", permission: "solace.counter", uc: "UC-018", fr: "FR-039, FR-040", task: "M10-01, M10-02", description: "Quét phiếu QR, xác nhận đã giao, cập nhật còn / tạm hết." },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { id: "SCR-018", title: "Người dùng", href: "/admin/users", permission: "user_roles.manage", uc: "UC-001", fr: "FR-002, FR-055", task: "M0-03, M15-03", description: "Tạo tài khoản, gán vai trò, khoá / mở, đặt lại mật khẩu." },
      { id: "SCR-030", title: "Vai trò & quyền", href: "/admin/roles", permission: "roles.manage", uc: "UC-001", fr: "FR-056", task: "M15-02", description: "Vai trò = nhóm quyền; chọn quyền cho từng vai trò, tạo vai trò mới." },
      { id: "SCR-019", title: "Wi-Fi văn phòng", href: "/admin/settings", permission: "network.manage", uc: "UC-008", fr: "FR-010", task: "M2-01", description: "Dải IP Wi-Fi văn phòng được chấm công, dải IP bị chặn (VPN)." },
      { id: "SCR-020", title: "Nhật ký thao tác", href: "/admin/audit", permission: "audit.view", uc: "UC-009", fr: "FR-004", task: "M0-07", description: "Ai làm gì, lúc nào, cũ → mới. Chỉ xem." },
    ],
  },
]

export const findBackOfficeScreen = (href: string) =>
  BACK_OFFICE_GROUPS.flatMap((g) => g.items).find((s) => s.href === href)!

/** Màn hình đầu tiên người này có quyền (mục "Khu quản lý" ở SCR-009). */
export const firstBackOfficeHref = (perms: readonly Permission[]) =>
  BACK_OFFICE_GROUPS.flatMap((g) => g.items).find((s) => perms.includes(s.permission))?.href ?? null
