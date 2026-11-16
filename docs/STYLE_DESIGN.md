---
project: "Fado Attendance (Ứng dụng chấm công vui vẻ)"
doc: STYLE_DESIGN
version: "1.0"
status: "Approved"
product_category: "Chấm công & nhân sự cơ bản + Quy trình phê duyệt + Gamification (điểm thưởng, đổi quà) — BRD 1.2"
preset: "Quy trình duyệt & biểu mẫu nội bộ (mobile-first) + §9.1 Mobile & field use, §9.2 Reward feedback (gamification), §9.3 Approval workflow, §9.4 Back-office HR, §9.5 Print & export, §9.6 Notification (Telegram), §9.7 Sensitive personal data, §9.8 Counter mode (quầy Solace)"
owner: "Nguyễn Minh Thuận (Product Owner)"
reviewer: "Nguyễn Minh Thuận (Technical Supporter)"
source_brd: "BRD.md v1.1"
created: "2026-11-12"
updated: "2026-11-12"
language: "vi"
template: "FDVC-T07 v2.0 — Thuan, 2026-11-11"
standard: FDVC-S07
---

# UI/UX & STYLE DESIGN — Fado Attendance

AI đọc file này **trước mọi thay đổi giao diện**. Muốn đổi phong cách thì sửa file này trước, rồi mới sửa code. Giá trị chưa được Product Owner xác nhận gắn `[Giả định]`.

## 1. Design Direction

| Item | Value |
|---|---|
| Product category | Chấm công trên điện thoại + đơn từ + điểm thưởng; khu HR/Admin trên máy tính |
| Preset · extensions | Quy trình duyệt & biểu mẫu nội bộ (mobile-first) · §9.1 → §9.8 |
| Primary users & context of use | Nhân viên (50–100 người) mở app trên điện thoại ở cửa/thang máy văn phòng 6 tầng, **vài giây mỗi sáng và chiều**, thường một tay; HR/Admin dùng máy tính để duyệt, xem bảng công |
| Primary devices | Điện thoại (iPhone iOS ≥ 16.4, Android ≥ 9, cài lên màn hình chính) cho nhân viên; máy tính (Chrome, Edge) cho HR/Admin — NFR-007 |
| Brand assets | Không có — dùng preset `[Giả định]` |
| Style keywords | Nhanh, vui, ấm áp, rõ ràng, đáng tin |
| Design principles | 1. **Chấm công trong ≤ 3 chạm** (NFR-006): mở app → nút Chấm → vân tay · 2. **Khoảnh khắc thưởng ngay sau khi chấm** (lời chúc, mở hộp, 🔥) nhưng không chặn người vội: bỏ qua được bằng một chạm · 3. **Luôn nói rõ đã ghi nhận chưa** — chỉ báo thành công khi server xác nhận · 4. Lỗi nói cách xử lý ("Bật Wi-Fi Fado") · 5. Khu HR gọn, mật độ vừa, ưu tiên hàng chờ cần xử lý |

## 2. Information Architecture

- **Navigation model:** app nhân viên — **thanh điều hướng dưới** 4 mục: Chấm công · Thành tích · Đơn · Tôi (Đổi quà là thẻ trong Thành tích, Phase 4). Khu Quản lý/HR/Admin/Quầy — **sidebar** trên máy tính, tự thu thành menu trên điện thoại; người có nhiều vai trò chuyển khu bằng mục "Khu quản lý" trong tab Tôi.
- **Sitemap:** Đăng nhập → Chấm công (trang chủ) → Thành tích (ví, chuỗi, hạng, đổi quà) → Đơn (của tôi, tạo mới) → Tôi (công ty / phòng ban / vị trí / manager, lịch công theo kỳ, thiết bị, Telegram, báo lỗi, nội quy) · Khu quản lý — menu nhóm theo việc, hiện theo quyền: **Quản lý** (Đơn chờ duyệt — manager) · **Nhân sự** (Nhân viên, Tổ chức, Thiết bị, Sự cố & báo lỗi, Giờ làm việc — HR) · **Báo cáo** (Bảng công — HR, BOD; Báo cáo chi phí quà — HR, BOD, Admin, Quản lý Solace) · **Solace** (Danh mục Solace, Xác nhận phiếu — Quản lý Solace) · **Hệ thống** (Người dùng & vai trò, Cấu hình, Nhật ký — Admin).

**Screen inventory**

| ID | Screen | Route | Roles | Use case · function | Primary action |
|---|---|---|---|---|---|
| SCR-001 | Đăng nhập | `/login` | Mọi người | UC-001 · FR-001 | Đăng nhập bằng Fado SSO |
| SCR-002 | Chấm công (trang chủ) | `/` | Mọi người | UC-003, UC-004 · FR-003, FR-008 → FR-011, FR-016, FR-022 | Chấm vào / Chấm ra |
| SCR-003 | Biên nhận & mở hộp (lớp phủ trên SCR-002) | `/` (sheet) | Mọi người | UC-003, UC-004 · FR-013, FR-014, FR-015, FR-016 | Mở hộp / Xong |
| SCR-004 | Thiết bị của tôi | `/me/device` | Mọi người | UC-002 · FR-005, FR-021 | Đăng ký thiết bị này |
| SCR-005 | Quy tắc, nội quy & điều khoản dữ liệu (một trang, M12-07) | `/policy` | Mọi người | UC-002 · FR-024 | Tôi đã đọc và đồng ý |
| SCR-006 | Thành tích & ví | `/rewards` | Mọi người | UC-007 · FR-016 → FR-019 | Xem lịch sử điểm |
| SCR-007 | Lịch công của tôi | `/me/calendar` | Mọi người | UC-017 · FR-035 | Đổi tháng |
| SCR-008 | Đơn của tôi + tạo đơn | `/requests`, `/requests/new` | Mọi người | UC-010, UC-015, UC-016 · FR-025, FR-026 (hủy), FR-033, FR-034 | Tạo đơn |
| SCR-009 | Tôi (cài đặt cá nhân) | `/me` | Mọi người | UC-014, UC-012 · FR-003 (hướng dẫn cài app), FR-029, FR-030 | Kết nối Telegram |
| SCR-010 | Đổi quà Solace | `/rewards/solace` | Mọi người | UC-018 · FR-039, FR-040 | Đổi món |
| SCR-011 | HR — Thiết bị & ngoại lệ | `/hr/devices` | HR | UC-002 · FR-006, FR-007 | Duyệt |
| SCR-012 | Quản lý — Đơn chờ duyệt (đổi 16/11/2026: HR không duyệt) | `/team/requests` | Quản lý trực tiếp | UC-010, UC-015, UC-016, UC-023 · FR-026, FR-048 | Duyệt / Từ chối |
| SCR-013 | ~~HR — Chấm hộ~~ — **Bỏ 16/11/2026** | ~~`/hr/proxy`~~ | — | ~~UC-011 · FR-027~~ | — |
| SCR-014 | HR — Sự cố & báo lỗi | `/hr/incidents` | HR | UC-012 · FR-028, FR-029 | Khai báo sự cố |
| SCR-015 | Bảng công theo kỳ 28 → 27 | `/hr/timesheet` | HR, BOD (chỉ xem, không mở SCR-016) | UC-017 · FR-036, FR-037 | Xuất Excel |
| SCR-016 | HR — Chi tiết ngày công | `/hr/timesheet/[userId]/[date]` | HR | UC-013, UC-017 · FR-019 (điều chỉnh điểm), FR-023, FR-036 | Điều chỉnh điểm |
| SCR-017 | Báo cáo chi phí quà | `/hr/rewards-report` | HR, BOD, Admin, Quản lý Solace | UC-018 · FR-041 | Đổi tháng |
| SCR-018 | Admin — Người dùng & vai trò | `/admin/users` | Admin | UC-001 · FR-002 | Lưu vai trò (lọc theo vai trò) |
| SCR-019 | Admin — Cấu hình | `/admin/settings` | Admin | UC-008 · FR-010, FR-012, FR-013, FR-020 (chỉ đọc), FR-024, FR-041 | Lưu |
| SCR-020 | Admin — Nhật ký | `/admin/audit` | Admin | UC-009 · FR-004 | Lọc |
| SCR-021 | Quản lý Solace — Danh mục Solace (đổi 16/11/2026) | `/solace/catalog` | Quản lý Solace | UC-018 · FR-039 | Thêm món |
| SCR-022 | Quản lý Solace — Xác nhận phiếu | `/solace/counter` | Quản lý Solace | UC-018 · FR-039 (còn/hết), FR-040 | Quét phiếu |
| SCR-023 | HR — Giờ làm việc (M12-02) | `/hr/work-schedule` | HR | UC-008 · FR-011, FR-008 | Lưu giờ làm việc |
| SCR-024 | HR — Nhân viên / onboarding (M13-01) | `/hr/employees` | HR | UC-023 · FR-048 | Hoàn tất onboarding |
| SCR-025 | HR — Tổ chức (M13-04) | `/hr/organization` | HR | UC-023 · FR-048 | Thêm công ty / phòng ban / vị trí |

**Main user flows**

| Use case | Flow |
|---|---|
| UC-001 | SCR-001 → Fado SSO → SCR-002 (lần đầu: SCR-005 nội quy → SCR-004 đăng ký thiết bị) |
| UC-002 | SCR-004 → vân tay/FaceID → "Chờ HR duyệt" · HR: SCR-011 → Duyệt → nhân viên thấy "Đang dùng" |
| UC-003 | SCR-002 Chấm vào → (selfie) → vân tay → SCR-003 lời chúc + mở hộp + 🔥 → SCR-002 |
| UC-004 | SCR-002 Chấm ra → vân tay → SCR-003 lời tạm biệt + giờ làm + dư công → SCR-002 |
| UC-007 | SCR-002 → tab Thành tích SCR-006 (ví, chuỗi, hạng) |
| UC-010, UC-015, UC-016 | SCR-008 (thấy "Người duyệt đơn: …") → Tạo đơn (chọn loại) → gửi → "Chờ duyệt" · Quản lý trực tiếp: SCR-012 → Duyệt / Từ chối (lý do) |
| UC-023 | Đăng nhập lần đầu → SCR-004 báo "Chờ HR hoàn tất hồ sơ" · HR: SCR-024 tab Chờ onboarding → bấm người → ngăn phải: Công ty → Phòng ban (gợi ý trưởng phòng làm manager) → Vị trí → Manager → Mã NV → Hoàn tất onboarding · Nhân viên: SCR-004 đăng ký thiết bị → HR SCR-011 duyệt → chấm công · Manager: nhóm menu "Quản lý" → SCR-012 |
| ~~UC-011~~ | Bỏ 16/11/2026 — quên / hỏng máy: SCR-008 tạo đơn bù công (UC-010) |
| UC-012 | SCR-014 → Khai báo sự cố → chọn người → Bù hàng loạt · NV: SCR-009 → Báo lỗi chấm công |
| UC-013 | SCR-015 → chọn người, ngày → SCR-016 (ảnh, nguồn, cờ) |
| UC-014 | SCR-009 → Kết nối Telegram → mở bot → Start → quay lại "Đã kết nối" |
| UC-017 | SCR-007 (nhân viên, theo kỳ 28 → 27) · SCR-015 lọc công ty / phòng ban → Xuất Excel (HR, BOD) |
| UC-018 | SCR-006 → Đổi quà SCR-010 → chọn món → phiếu QR đếm ngược · Quầy: SCR-022 → quét → Đã giao |
| UC-008, UC-009 | SCR-019 cấu hình · SCR-020 nhật ký |

## 3. Design Tokens

Định nghĩa trong `app/globals.css` (`:root` và `.dark`). Component chỉ dùng token, không dùng mã màu trực tiếp.

### 3.1 Color

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--primary` | `oklch(0.546 0.245 262.881)` | `oklch(0.623 0.214 259.815)` | Nút Chấm, link, mục đang chọn |
| `--ring`, `--sidebar-primary`, `--chart-1` | = primary | = primary | Viền focus, mục sidebar đang chọn |
| `--reward` | `oklch(0.646 0.222 41.116)` | `oklch(0.705 0.213 47.604)` | 🔥 chuỗi, hộp điểm, số điểm — màu "vui" riêng (Cam) |
| `--success` | `oklch(0.627 0.194 149.214)` | `oklch(0.723 0.219 149.579)` | Đúng giờ, đã duyệt, đã cộng |
| `--warning` | `oklch(0.666 0.179 58.318)` | `oklch(0.769 0.188 70.08)` | Chờ duyệt, treo, đi muộn |
| `--info` | `oklch(0.546 0.245 262.881)` | `oklch(0.623 0.214 259.815)` | Nghỉ phép, công tác, nửa ngày |
| `--destructive` | shadcn mặc định | shadcn mặc định | Từ chối, vắng, lỗi |
| `--chart-2…5` | Xanh ngọc, Cam, Tím violet, Xanh lục bảo (bảng màu tham chiếu) | bản dark tương ứng | Báo cáo chi phí quà |

- **Primary color:** **Xanh dương** — Product Owner chốt 2026-11-12 sau khi xem prototype (đã cân nhắc Chàm, Xanh ngọc). Màu "vui" `--reward`: **Cam** — chốt cùng ngày (đã cân nhắc Tím violet, Đỏ hồng).
- **Brand color:** Không có · **Base color:** neutral · **Dark mode:** Có, theo cài đặt của máy (chốt 2026-11-12)

**Status colors** — trạng thái nghiệp vụ (BRD 2.3.2) luôn hiển thị bằng Badge có chữ, không chỉ bằng màu:

| Status | Token | Badge variant |
|---|---|---|
| Thiết bị: Chờ duyệt · Đang dùng · Từ chối · Đã thu hồi | warning · success · destructive · muted | `warning` · `success` · `destructive` · `secondary` |
| Đơn: Chờ duyệt · Đã duyệt · Từ chối · Đã hủy | warning · success · destructive · muted | `warning` · `success` · `destructive` · `secondary` |
| Ngày công: Đang làm · Đã tính · Thiếu chấm ra | info · — · warning | `outline` · không badge · `warning` |
| Phân loại ngày: Đúng giờ · Đi muộn · Thiếu công · Nửa ngày · Vắng · Nghỉ phép · Công tác · Lễ · Cần HR kiểm tra | success · warning · warning · info · destructive · info · info · muted · destructive | `success` · `warning` · `warning` · `info` · `destructive` · `info` · `info` · `secondary` · `destructive` (viền) |
| Điểm treo: Treo · Đã cộng · Đã hủy | warning · success · muted | `warning` · `success` · `secondary` |
| Phiếu đổi quà: Đang giữ · Đã giao · Hết hạn | warning · success · muted | `warning` · `success` · `secondary` |
| Tháng: Đang mở (tạm tính) · Đã chốt | info · success | `outline` · `success` |
| Nhãn nguồn: BC · CH · SC · Ngoại lệ thiết bị | muted | `secondary` (chữ nhỏ) |

### 3.2 Typography

| Item | Value |
|---|---|
| Font family | Inter (subset `latin`, `vietnamese`); mono: Geist Mono |
| Body text | 16px trên app nhân viên; 14px ở khu HR/Admin |
| Page title · section title | 24px semibold · 18px semibold |
| Số lớn (giờ chấm, 🔥 số ngày, số điểm) | 40–56px bold, `tabular-nums` |
| Caption | 12–13px, `text-muted-foreground` |
| Numbers | `tabular-nums`, căn phải trong bảng |

### 3.3 Spacing, Radius & Elevation

| Item | Value |
|---|---|
| Spacing scale | Bội số 4px |
| Radius | `--radius: 0.625rem` |
| Elevation | Bóng đổ chỉ cho sheet, dialog, popover; card dùng viền; thẻ hộp điểm có bóng nhẹ khi mở |

### 3.4 Motion

Chuyển động thông thường 150–200ms, ease-out. Hiệu ứng thưởng (mở hộp, 🔥 tăng số, chúc mừng mốc) tối đa 1,2 giây, bỏ qua được bằng một chạm; tôn trọng `prefers-reduced-motion` (chỉ hiện kết quả, không animation).

## 4. Layout & Responsive

| Item | Value |
|---|---|
| App shell | Nhân viên: header gọn (tên, avatar) + nội dung + thanh điều hướng dưới (4 mục, vùng chạm 56px). HR/Admin/Quầy: sidebar thu gọn được + header breadcrumb |
| Content width | Nhân viên: tối đa 480px, căn giữa trên máy tính. HR/Admin: full-width |
| Density | Nhân viên: thoáng — nút Chấm cao ≥ 64px, nút thường 44px. HR/Admin: vừa — hàng bảng 40px, nút 36px |
| Breakpoints | Mobile < 768px · Tablet 768–1279px · Desktop ≥ 1280px |
| Responsive behavior | Bảng công rộng: cuộn ngang, cột tên cố định; trên điện thoại hiện danh sách theo người, chạm để xem ngày. Hành động chính của nhân viên ở vùng ngón cái (nửa dưới màn hình) |

## 5. Components

Thư viện: shadcn/ui (Base UI). Chỉ thêm component khi màn hình cần; component tự viết trong `components/`.

| Component | Usage convention |
|---|---|
| Button | Nút Chấm vào/Chấm ra: full-width, `default`, cao ≥ 64px, có icon vân tay; mỗi màn hình một nút `default`; còn lại `outline` / `ghost` |
| Card | Thẻ "Hôm nay" (giờ vào/ra, trạng thái), thẻ 🔥 chuỗi, thẻ hạng, thẻ ví |
| Sheet / Drawer | SCR-003 biên nhận & mở hộp (drawer từ dưới lên trên mobile); xem nhanh chi tiết ở HR |
| Badge | Mọi trạng thái §3.1; thêm variant `success`, `warning`, `info`, `reward` |
| Table | Khu HR: header dính khi cuộn; bảng công có cột đầu cố định |
| Form | Nhãn phía trên ô; lỗi dưới ô màu destructive; ngày bằng `calendar` + `popover` |
| Tabs | Thành tích: Ví · Chuỗi · Hạng; HR Thiết bị: Chờ duyệt · Đang dùng · Ngoại lệ |
| Progress | Tiến tới mốc chuỗi tiếp theo, tới hạng tiếp theo |
| AlertDialog | Từ chối (bắt buộc lý do), thu hồi thiết bị, khai báo sự cố, xác nhận đổi quà |
| Toast | `sonner`, phía trên trên mobile (không che thanh dưới), 4 giây |

## 6. Interaction Patterns

| Pattern | Convention |
|---|---|
| Trang Chấm công (SCR-002) | Trên cùng: lời chào ngắn + giờ hiện tại lớn; thẻ "Hôm nay"; nút Chấm duy nhất (tự đổi Chấm vào ↔ Chấm ra); dưới: dải 🔥 chuỗi + lịch T2–T6 hai tuần |
| Luồng chấm | Bấm → trạng thái "Đang kiểm tra Wi-Fi…" → hộp thoại vân tay của hệ điều hành → "Đang ghi nhận…" (khoá nút) → SCR-003. Không cập nhật lạc quan: chỉ hiện biên nhận khi server trả `ok` |
| List page (khu HR) | Tiêu đề + nút chính → thanh lọc (trạng thái, tên, tháng) → bảng → phân trang 20 |
| Hàng chờ HR | Số đếm trên mục menu (thiết bị, đơn, báo lỗi chờ xử lý); sắp cũ nhất trước |
| Detail page | Tiêu đề + badge trạng thái + hành động → khối thông tin → lịch sử (audit) |
| Form đơn | Một cột; chọn loại đơn trước (Bù công · Nghỉ phép · Công tác); trường hiện theo loại; nút Gửi cố định ở chân |
| Search & filter | Ô tìm có debounce 300ms; bộ lọc giữ trên URL |
| Loading | Skeleton đúng hình nội dung; nút Chấm hiện spinner trong nút |
| Empty | Icon + một câu + nút hành động ("Chưa có đơn nào — Tạo đơn") |
| Error | Câu dễ hiểu + cách xử lý + nút Thử lại + "Báo lỗi chấm công" (FR-029) khi lỗi ở luồng chấm |
| Destructive action | `AlertDialog`, nút xác nhận `destructive` |
| Feedback & notification | Toast cho kết quả thao tác; thông báo trong app (số đếm) + Telegram theo BRD 2.3.4 |
| Mất mạng | Banner "Không có kết nối — chấm công cần Internet", khoá nút Chấm (AC-006) |

## 7. Content & Formatting

- **Voice & tone:** xưng "bạn", gọi tên ("Chào buổi sáng Thuận!"); câu ngắn, vui vừa phải, không trẻ con; nhãn nút là động từ: "Chấm vào", "Gửi đơn", "Duyệt", "Đổi món".
- **Thuật ngữ hiển thị** đúng BRD 7.1: Chấm vào/Chấm ra, Đúng giờ, Đi muộn, Đủ công, Nửa ngày, Dư công, Hộp điểm, Điểm treo, Chuỗi đúng giờ, Mốc chuỗi, Hạng chuyên cần (💎 Kim cương, 🥇 Vàng, 🥈 Bạc), Bù công, Sự cố, Ngoại lệ thiết bị (không còn "Chấm hộ" — bỏ 16/11/2026).
- **Locale vi-VN:** ngày `dd/MM/yyyy`, giờ 24h `HH:mm`, số `1.234.567`, tiền `1.234.567 ₫`, điểm "1.095 điểm"; thời lượng "8 giờ 19 phút".
- **UI languages:** Tiếng Việt — nhãn dài, chừa chỗ, không cắt chữ.
- **Error messages:** nói điều gì xảy ra và người dùng cần làm gì (theo `SYSTEM_DESIGN.md` §5.6).

## 8. Accessibility

- Mục tiêu WCAG 2.2 mức AA: tương phản chữ ≥ 4.5:1, chữ lớn và thành phần giao diện ≥ 3:1 (kiểm cả `--reward` trên nền trắng và tối).
- Focus luôn nhìn thấy (`ring`); luồng HR dùng được bằng bàn phím.
- Vùng chạm trên mobile ≥ 44×44px (nút Chấm ≥ 64px); icon-only button có `aria-label`; ảnh có `alt`; trạng thái không chỉ bằng màu (Badge có chữ); hiệu ứng thưởng có văn bản tương đương ("Bạn nhận 6 điểm").

## 9. Domain Extensions

### 9.1 Mobile & field use

| Item | Convention |
|---|---|
| PWA | Màn hình "Cài app" hướng dẫn theo iPhone/Android ở SCR-009; iPhone **bắt buộc** cài lên màn hình chính trước khi đăng ký thiết bị (giữ khóa thiết bị — R-06); mở app vào thẳng SCR-002 |
| Thao tác một tay | Nút Chấm và thanh điều hướng ở nửa dưới; không có thao tác vuốt bắt buộc |
| Mạng | Chỉ chấm khi online; báo rõ khi không phải Wi-Fi Fado (gợi ý tắt 4G/VPN) |
| Camera | Selfie bằng camera trước (ô chọn ảnh mở thẳng camera); khung tròn hướng dẫn; chụp lại được trước khi gửi |
| Vân tay/FaceID | Trước hộp thoại hệ điều hành hiện một câu "Xác thực để chấm công"; huỷ → "Bạn đã hủy, bấm lại để chấm" |

### 9.2 Reward feedback (gamification)

| Item | Convention |
|---|---|
| Mở hộp (SCR-003) | Hộp quà rung nhẹ → chạm để mở → số điểm hiện lớn màu `--reward` + nhãn hộp (Thường / Khá / Hiếm ✨ / Jackpot 🎉); dưới số ghi "Treo — sẽ cộng khi bạn đủ công hôm nay" |
| Jackpot, mốc chuỗi | Hiệu ứng confetti ≤ 1,2 giây; câu chúc mừng riêng; không âm thanh mặc định `[Giả định]` |
| 🔥 Chuỗi | Ngọn lửa + số ngày lớn; dải T2–T6 hai tuần (✓ đúng giờ, ● giữ chuỗi, ✕ đứt, trống tương lai); "Còn N ngày tới mốc X: +Y điểm" kèm `Progress` |
| Hạng tháng | Thẻ 💎/🥇/🥈 "tạm tính" + "còn N ngày đúng giờ để lên hạng"; sau chốt hiện badge "Đã chốt" |
| Mất điểm treo, đứt chuỗi | Giọng an ủi, khích lệ ("Không sao, mai bắt đầu chuỗi mới nhé!"); không màu đỏ cảnh cáo |
| Không ép buộc | Hiệu ứng bỏ qua bằng một chạm; người vội vẫn thấy biên nhận ngay ở dòng đầu |

### 9.3 Approval workflow

| Item | Convention |
|---|---|
| Hàng chờ | SCR-011 (HR), SCR-012 (quản lý trực tiếp — chỉ đơn của nhân viên mình), SCR-024 (HR — người chưa có quản lý) có số đếm; mỗi dòng: người, loại, ngày, thời điểm gửi; Duyệt / Từ chối ngay trên dòng |
| Từ chối | `AlertDialog` bắt buộc lý do (BR-027) |
| Tự duyệt | Thiết bị: dòng của chính HR hiện badge "Của bạn — cần người khác duyệt", nút Duyệt khoá (BR-001). Đơn: không ai là quản lý của chính mình nên đơn của mình không bao giờ vào hàng chờ của mình. SCR-024: dòng của chính HR khoá, badge "Bạn — HR khác sửa" |
| Màn hình Nhân viên (SCR-024) | Lọc: Chờ onboarding (mặc định khi có người chờ, số đếm trên menu) · Chưa đăng ký thiết bị · Tất cả + ô tìm. Mỗi dòng: tên + badge (Chờ onboarding · Chưa đăng ký thiết bị · BOD — không chấm công · Manager của N người), email · mã NV, "công ty · phòng ban · vị trí · Manager: …"; bấm dòng → `Sheet` bên phải: 4 ô chọn + Mã NV, lỗi dưới từng ô; nút chính "Hoàn tất onboarding" (người đã onboarding: "Lưu"), phụ "Lưu nháp". Dòng của chính HR khoá |
| Tổ chức (SCR-025) | 3 tab Công ty · Phòng ban · Vị trí; mỗi mục: tên + số người (+ số phòng ban, trưởng phòng), Sửa / Xoá (khoá khi còn người, `AlertDialog` khi xoá); form thêm ở cuối |
| Chốt công (BR-036) | Đơn còn chờ có ngày thuộc kỳ đã chốt: thay nút Duyệt / Hủy bằng badge "Quá hạn chốt công"; SCR-012 nhắc "duyệt trước hết ngày 27"; SCR-015 ghi kỳ đã chốt / đang mở |
| Quy tắc duyệt (SCR-012) | Trang chỉ giữ tiêu đề + một dòng mô tả + "Hạn duyệt: dd/MM/yyyy" cạnh tab; quy tắc chi tiết (đơn của ai, hạn, sau khi duyệt, bù công, WFH / công tác, từ chối) trong nút "Quy tắc duyệt" mở `Sheet` bên phải — không đặt đoạn mô tả dài trên trang (mobile) |
| Ngày có đơn đã duyệt (SCR-002) | Công tác / WFH / nghỉ phép cả ngày: thay nút Chấm bằng thẻ `info` "Hôm nay bạn … — không cần chấm công" + giờ ghi nhận; form tạo đơn (SCR-008) không còn đoạn giải thích dưới loại đơn WFH / công tác |
| Đơn đã xử lý | Khoá form, hiện người duyệt, thời điểm, ghi chú |
| Dòng thời gian | Chi tiết đơn/thiết bị: Gửi → Duyệt/Từ chối (ai, khi nào, ý kiến) |

### 9.4 Back-office HR (bảng công)

| Item | Convention |
|---|---|
| Bảng công tháng (SCR-015) | Hàng = nhân viên, cột = ngày 1 → 31, ô là ký hiệu PROPOSAL Phụ lục A.13 (X, M, ½, P, P½, CT, L, V; hậu tố ·BC ·CH ·SC); T7/CN tô xám; cột tổng ở cuối; chạm ô → SCR-016 |
| Chi tiết ngày (SCR-016) | Giờ vào/ra thật và giờ tính công, nguồn, IP (che octet cuối), cờ (Thiếu selfie, Ra sau 20:00, Không phải tôi), selfie, lịch sử sự kiện và điểm |
| Bộ lọc | Tháng, tên, chỉ người có cờ |

### 9.5 Print & export

| Item | Convention |
|---|---|
| Excel bảng công | 2 sheet "Bảng công", "Chi tiết" theo PROPOSAL Phụ lục A.13; tên file `bang-cong-YYYY-MM.xlsx`; số dùng định dạng Việt Nam; dòng đầu ghi tháng và thời điểm xuất |
| In | Không áp dụng — không có yêu cầu in |

### 9.6 Notification (trong app + Telegram)

| Item | Convention |
|---|---|
| Trong app | Số đếm trên mục menu HR; toast cho kết quả thao tác |
| Tin Telegram | Một dòng tiêu đề có emoji + 1–3 dòng số liệu; chỉ thông tin tối thiểu (tên gọi, giờ, điểm, chuỗi — BR-028); nút "Không phải tôi" ở biên nhận; tin cho HR có nút "Mở trong app", không có nút Duyệt |
| Mẫu | "☀️ Chào buổi sáng Thuận! ✅ Chấm vào 08:21 · 🎁 +6 (treo) · 🔥 8 ngày" · "👋 Hẹn mai gặp lại! Ra 17:45 · 8h15 · ⏱ +2" · "🔥 10 ngày đúng giờ! +100 điểm" |

### 9.7 Sensitive personal data

| Item | Convention |
|---|---|
| Selfie | Chỉ HR thấy, trong SCR-016; ảnh tải khi bấm "Xem ảnh" (không hiện sẵn trong danh sách); ảnh hết hạn hiện "Ảnh đã hết hạn lưu" |
| IP | Che octet cuối (`118.69.x.•••`) |
| Điều khoản | SCR-005 ngôn ngữ đời thường: thu gì (ảnh, IP, Telegram nếu kết nối), ai xem, lưu bao lâu, sinh trắc không rời máy |

### 9.8 Counter mode (quầy Solace — Phase 4)

| Item | Convention |
|---|---|
| SCR-023 | Form 7 ô giờ (`type="time"`, bước 5 phút) 2 cột ở desktop; gợi ý "Nửa buổi sáng là …" dưới ô Hạn vào muộn; khối "Xem trước một ngày công" (dải giờ màu + chú giải chữ — màu không đứng một mình) cập nhật khi gõ; lỗi tại ô; cột phải lịch sử bộ giờ (Đang áp dụng / Sắp áp dụng + Xoá / Đã thay). Cùng dải giờ dùng ở SCR-005 tab Quy tắc chấm công (thẻ giờ làm nền primary, bảng ký hiệu, ví dụ tính bằng engine, tình huống dạng `details` mở/đóng) |
| SCR-022 | Màn hình lớn, chữ ≥ 20px; vùng quét QR chiếm nửa trên; kết quả quét hiện tên người, món, giá điểm, nút "Đã giao" to; danh sách món có công tắc Còn / Tạm hết |
| Phiếu của nhân viên (SCR-010) | Mã QR lớn, độ sáng tối đa nếu được, đếm ngược 15 phút; hết hạn → nút "Tạo lại" |

## 10. Do / Don't

| Do | Don't |
|---|---|
| Hiện biên nhận chỉ khi server xác nhận | Hiện "Đã chấm" lạc quan trước khi có phản hồi |
| Cho bỏ qua hiệu ứng thưởng bằng một chạm | Bắt xem hết animation mới chấm xong |
| Nói cách xử lý trong mọi lỗi ("Bật Wi-Fi Fado") | Hiện mã lỗi kỹ thuật, stack trace |
| Dùng `--reward` (Cam) cho điểm, 🔥, hộp | Dùng màu đỏ cho đứt chuỗi hay mất điểm treo |
| Badge có chữ cho mọi trạng thái | Chỉ dùng màu để phân biệt trạng thái |
| Một nút chính mỗi màn hình | Đặt nhiều nút cùng màu `default` cạnh nhau |

## Change Log

| Version | Date | Description | Author |
|---|---|---|---|
| 0.1 | 2026-11-12 | Bản đầu theo preset Quy trình duyệt & biểu mẫu nội bộ + 8 phần mở rộng | design-docs |
| 1.0 | 2026-11-12 | Product Owner duyệt sau khi xem prototype trang Chấm công: chốt Xanh dương, Cam, chế độ tối theo máy | Nguyễn Minh Thuận |
| 1.0 | 2026-11-16 | Bỏ SCR-013 Chấm hộ (menu HR, sitemap, thuật ngữ); hướng dẫn "Quên điện thoại" ở SCR-005 trỏ tới đơn bù công; bỏ hậu tố ·CH và cột "Chấm hộ" ở SCR-015 | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-16 | Quản lý trực tiếp duyệt đơn: SCR-012 → `/team/requests` (nhóm menu "Quản lý", hiện cho người có người báo cáo); thêm SCR-024 HR — Nhân viên; SCR-021 Danh mục Solace chuyển sang HR `/hr/solace`; SCR-008 hiện người duyệt đơn | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-16 | Vai trò BOD, Quản lý Solace; menu khu quản lý nhóm theo việc, hiện theo quyền; SCR-024 thành form onboarding trong ngăn phải, thêm SCR-025 Tổ chức; SCR-021 → `/solace/catalog`; SCR-007, SCR-015 theo kỳ công 28 → 27, lọc công ty / phòng ban; badge "Quá hạn chốt công" | Nguyễn Minh Thuận (PO) |
