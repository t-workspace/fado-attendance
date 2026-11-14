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
  solace: { id: "SCR-010", title: "Đổi quà Solace", href: "/rewards/solace", roles: ["EMPLOYEE"], uc: "UC-018", fr: "FR-039, FR-040", task: "M10-01, M10-02", description: "Chọn món, nhận phiếu QR 15 phút, đưa quầy quét." },
  requests: { id: "SCR-008", title: "Đơn của tôi", href: "/requests", roles: ["EMPLOYEE"], uc: "UC-010, UC-015, UC-016", fr: "FR-025, FR-026, FR-033, FR-034", task: "M7-01, M9-01, M9-02, M9-07", description: "Tạo đơn nghỉ phép, làm việc tại nhà (cả ngày / theo buổi), công tác, bù công. Xem trạng thái, hủy đơn chờ." },
  device: { id: "SCR-004", title: "Thiết bị của tôi", href: "/me/device", roles: ["EMPLOYEE"], uc: "UC-002", fr: "FR-005, FR-021", task: "M1-01, M6-02", description: "Đăng ký điện thoại bằng vân tay/FaceID (Passkey), chờ HR duyệt." },
  calendar: { id: "SCR-007", title: "Lịch công của tôi", href: "/me/calendar", roles: ["EMPLOYEE"], uc: "UC-017", fr: "FR-035", task: "M9-03", description: "Lịch tháng có ký hiệu từng ngày, giờ vào/ra." },
  policy: { id: "SCR-005", title: "Nội quy & điều khoản dữ liệu", href: "/policy", roles: ["EMPLOYEE"], uc: "UC-002", fr: "FR-024", task: "M6-01, M12-06", description: "Quy tắc chấm công & tính công (theo giờ HR đặt); đọc và đồng ý nội quy, điều khoản ảnh selfie và Telegram." },
}

export type NavGroup = { label: string; roles: AppRole[]; items: Screen[] }

export const BACK_OFFICE_GROUPS: NavGroup[] = [
  {
    label: "HR",
    roles: ["HR"],
    items: [
      { id: "SCR-011", title: "Thiết bị & ngoại lệ", href: "/hr/devices", roles: ["HR"], uc: "UC-002", fr: "FR-006, FR-007", task: "M1-02, M1-03", description: "Duyệt, từ chối, thu hồi thiết bị; bật ngoại lệ thiết bị ≤ 14 ngày." },
      { id: "SCR-012", title: "Đơn chờ duyệt", href: "/hr/requests", roles: ["HR"], uc: "UC-010, UC-015, UC-016", fr: "FR-026", task: "M7-01, M9-01, M9-02, M9-07", description: "Duyệt / từ chối đơn nghỉ phép, làm việc tại nhà, công tác, bù công." },
      { id: "SCR-013", title: "Chấm hộ", href: "/hr/proxy", roles: ["HR"], uc: "UC-011", fr: "FR-027", task: "M7-02", description: "Chấm vào/ra cho người có mặt trước HR, bắt buộc lý do." },
      { id: "SCR-014", title: "Sự cố & báo lỗi", href: "/hr/incidents", roles: ["HR"], uc: "UC-012", fr: "FR-028, FR-029", task: "M7-03, M7-04", description: "Khai báo sự cố, bù công hàng loạt; xem báo lỗi chấm công." },
      { id: "SCR-023", title: "Giờ làm việc", href: "/hr/work-schedule", roles: ["HR"], uc: "UC-008", fr: "FR-011, FR-008", task: "M12-02", description: "Khung chấm, giờ vào / về, hạn vào muộn, nghỉ trưa theo ngày áp dụng." },
      { id: "SCR-015", title: "Bảng công tháng", href: "/hr/timesheet", roles: ["HR"], uc: "UC-017", fr: "FR-036, FR-037", task: "M9-04, M9-05", description: "Bảng công theo ký hiệu, xuất Excel 2 sheet." },
      { id: "SCR-017", title: "Báo cáo chi phí quà", href: "/hr/rewards-report", roles: ["HR", "ADMIN"], uc: "UC-018", fr: "FR-041", task: "M10-03", description: "Điểm phát, điểm đã đổi, quy ra tiền, cảnh báo ngân sách." },
    ],
  },
  {
    label: "Admin hệ thống",
    roles: ["ADMIN"],
    items: [
      { id: "SCR-018", title: "Người dùng & vai trò", href: "/admin/users", roles: ["ADMIN"], uc: "UC-001", fr: "FR-002", task: "M0-03", description: "Gán vai trò HR, Admin, Quầy Solace." },
      { id: "SCR-019", title: "Cấu hình", href: "/admin/settings", roles: ["ADMIN"], uc: "UC-008", fr: "FR-010, FR-012, FR-013, FR-020, FR-024, FR-041", task: "M2-01, M3-01, M4-01, M4-02, M6-01, M10-03", description: "IP văn phòng, lịch lễ, lời chúc, quy tắc điểm, nội quy, ngân sách." },
      { id: "SCR-020", title: "Nhật ký thao tác", href: "/admin/audit", roles: ["ADMIN"], uc: "UC-009", fr: "FR-004", task: "M0-07", description: "Ai làm gì, lúc nào, cũ → mới. Chỉ xem." },
      { id: "SCR-021", title: "Danh mục Solace", href: "/admin/solace", roles: ["ADMIN"], uc: "UC-018", fr: "FR-039", task: "M10-01", description: "Món, giá, giá điểm, còn / tạm hết." },
    ],
  },
  {
    label: "Quầy Solace",
    roles: ["SOLACE_STAFF"],
    items: [
      { id: "SCR-022", title: "Xác nhận phiếu", href: "/solace/counter", roles: ["SOLACE_STAFF"], uc: "UC-018", fr: "FR-039, FR-040", task: "M10-01, M10-02", description: "Quét phiếu QR, xác nhận đã giao, cập nhật còn / tạm hết." },
    ],
  },
]

export const findBackOfficeScreen = (href: string) =>
  BACK_OFFICE_GROUPS.flatMap((g) => g.items).find((s) => s.href === href)!
