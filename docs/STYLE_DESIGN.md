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
updated: "2026-11-18"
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
| SCR-001 | Đăng nhập | `/login` | Mọi người | UC-001 · FR-001, FR-054 | Phase demo: form **email + mật khẩu** (nút chính) + nút Fado SSO viền (bấm → hộp "Fado SSO mở ở bản chính thức"), badge "Bản demo"; Phase chính thức: chỉ nút Fado SSO |
| SCR-002 | Chấm công (trang chủ) | `/` | Mọi người | UC-003, UC-004 · FR-003, FR-008 → FR-011, FR-016, FR-022 | Chấm vào / Chấm ra |
| SCR-003 | Biên nhận & mở hộp (lớp phủ trên SCR-002) | `/` (sheet) | Mọi người | UC-003, UC-004 · FR-013, FR-014, FR-015, FR-016 | Mở hộp / Xong |
| SCR-004 | Thiết bị của tôi | `/me/device` | Mọi người | UC-002 · FR-005, FR-021 | Đăng ký thiết bị này |
| SCR-005 | Quy tắc, nội quy & điều khoản dữ liệu (một trang, M12-07) | `/policy` | Mọi người | UC-002 · FR-024 | Tôi đã đọc và đồng ý |
| SCR-006 | Thành tích & ví | `/rewards` | Mọi người | UC-007 · FR-016 → FR-019 | Xem lịch sử điểm |
| SCR-007 | Lịch công của tôi | `/me/calendar` | Mọi người | UC-017 · FR-035 | Đổi tháng |
| SCR-008 | Đơn của tôi + tạo đơn | `/requests`, `/requests/new` | Mọi người | UC-010, UC-015, UC-016 · FR-025, FR-026 (hủy), FR-033, FR-034 | Tạo đơn |
| SCR-009 | Tôi (cài đặt cá nhân) | `/me` | Mọi người | UC-014, UC-012 · FR-003 (hướng dẫn cài app), FR-029, FR-030, FR-055 (đổi mật khẩu — ngăn dưới, Phase demo) | Kết nối Telegram |
| SCR-010 | Đổi quà Solace | `/rewards/solace` | Mọi người | UC-018 · FR-039, FR-040 | Đổi món |
| SCR-011 | HR — Thiết bị & ngoại lệ | `/hr/devices` | HR | UC-002 · FR-006, FR-007 | Duyệt |
| SCR-012 | Quản lý — Đơn chờ duyệt (đổi 16/11/2026: HR không duyệt) | `/team/requests` | Quản lý trực tiếp | UC-010, UC-015, UC-016, UC-023 · FR-026, FR-048 | Duyệt / Từ chối |
| SCR-013 | ~~HR — Chấm hộ~~ — **Bỏ 16/11/2026** | ~~`/hr/proxy`~~ | — | ~~UC-011 · FR-027~~ | — |
| SCR-014 | HR — Sự cố & báo lỗi | `/hr/incidents` | HR | UC-012 · FR-028, FR-029 | Khai báo sự cố |
| SCR-015 | Bảng công theo kỳ 28 → 27 | `/hr/timesheet` | HR, BOD (chỉ xem, không mở SCR-016) | UC-017 · FR-036, FR-037 | Xuất Excel |
| SCR-016 | HR — Chi tiết ngày công | `/hr/timesheet/[userId]/[date]` | HR | UC-013, UC-017 · FR-019 (điều chỉnh điểm), FR-023, FR-036 | Điều chỉnh điểm |
| SCR-017 | Báo cáo chi phí quà (+ ngân sách — HR) | `/hr/rewards-report` | HR, BOD | UC-018 · FR-041 | Đổi tháng |
| SCR-018 | Admin — Người dùng | `/admin/users` | Admin | UC-001 · FR-002, FR-055 | Thêm người dùng (ngăn phải, mật khẩu tạm sinh sẵn) · lưu vai trò (checkbox theo bảng `roles`) · Khoá / Mở · Đặt lại mật khẩu; lọc theo vai trò, tìm |
| SCR-019 | Admin — Wi-Fi văn phòng (18/11: lịch, nội quy, lời chúc → SCR-031; quy tắc điểm → SCR-029) | `/admin/settings` | Admin | UC-008 · FR-010 | Thêm dải IP |
| SCR-020 | Admin — Nhật ký | `/admin/audit` | Admin | UC-009 · FR-004 | Lọc |
| SCR-021 | Nhân viên Solace — Danh mục Solace | `/solace/catalog` | Nhân viên Solace | UC-018 · FR-039 | Thêm món |
| SCR-022 | Nhân viên Solace — Xác nhận phiếu | `/solace/counter` | Nhân viên Solace | UC-018 · FR-039 (còn/hết), FR-040 | Quét phiếu |
| SCR-023 | HR — Giờ làm việc (M12-02) | `/hr/work-schedule` | HR | UC-008 · FR-011, FR-008 | Lưu giờ làm việc |
| SCR-024 | HR — Nhân viên / onboarding (M13-01, M15-04) | `/hr/employees` | HR | UC-023 · FR-048, FR-055, FR-057 | Thêm nhân viên · ngăn phải: danh sách **phân công** (thêm / sửa / xoá, ★ chính) + mã NV + miễn chấm công → Hoàn tất onboarding |
| SCR-025 | HR — Tổ chức (M13-04, M15-04) | `/hr/organization` | HR | UC-023 · FR-048, FR-057 | Tab Công ty (công ty mẹ) · Phòng ban (bộ phận = phòng ban con) · Vị trí · Nơi làm việc |
| SCR-026 | Vinh danh tháng (M5-03) | `/rewards/honors` | Mọi người (gồm BOD — chỉ xem) | UC-007 · FR-051 | Ẩn / hiện tên tôi |
| SCR-027 | Thông tin công việc (M13-07, M15-09) | `/me/work` | Mọi người | UC-023 · FR-048, FR-057 | Chỉ xem — mỗi phân công một thẻ **"Công việc & tổ chức"** (mẫu PO 18/11): icon cặp, tiêu đề chữ hoa; lưới 2 cột (1 cột trên điện thoại) nhãn trái xám — giá trị phải đậm, kẻ dưới: Mã nhân viên, Công ty, Phòng ban, Bộ phận, Quản lý trực tiếp, Loại hình lao động, Ngày vào làm, Nơi làm việc |
| SCR-028 | Quy tắc tính điểm (M5-08) | `/rewards/rules` | Mọi người | UC-007 · FR-014 → FR-018, FR-020, FR-040 | Xem danh mục đổi quà |
| SCR-029 | HR — Cấu hình điểm (M15-07) | `/hr/reward-rules` | HR | UC-008 · FR-020 | Bảng 4 loại hộp (điểm thấp nhất / cao nhất / tỉ lệ %), tổng tỉ lệ + kỳ vọng tính ngay, lỗi giới hạn hiện dưới bảng → Lưu phiên bản mới (từ ngày mai) |
| SCR-030 | Admin — Vai trò & quyền (M15-02) | `/admin/roles` | Admin | UC-001 · FR-056 | Mỗi vai trò một thẻ: tên, mã, số người, quyền theo nhóm (checkbox) → Lưu; Thêm vai trò |
| SCR-031 | HR — Lịch, nội quy & lời chúc (M15-06) | `/hr/settings` | HR | UC-008 · FR-012, FR-013, FR-024 | Lưu ngày lễ / ban hành nội quy / lưu câu chúc |

**Main user flows**

| Use case | Flow |
|---|---|
| UC-001 | SCR-001 → Fado SSO → SCR-002 (lần đầu: SCR-005 nội quy → SCR-004 đăng ký thiết bị) |
| UC-002 | SCR-004 → vân tay/FaceID → "Chờ HR duyệt" · HR: SCR-011 → Duyệt → nhân viên thấy "Đang dùng" |
| UC-003 | SCR-002 Chấm vào → (selfie) → vân tay → SCR-003 lời chúc + mở hộp + 🔥 → SCR-002 |
| UC-004 | SCR-002 Chấm ra → vân tay → SCR-003 lời tạm biệt + giờ làm + dư công → SCR-002 |
| UC-007 | SCR-002 → tab Thành tích SCR-006 (ví, chuỗi, hạng) → thẻ "🏆 Vinh danh tháng" → SCR-026 |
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
| Badge | Mọi trạng thái §3.1; thêm variant `success`, `warning`, `info`, `reward`. Nền nhạt theo token, chữ `foreground` (AA §8); `success` (PO 17/11 — trông tươi, không xỉn): nền `success/10`, viền `success/30`, icon màu `success` (VD "Đang ở Wi-Fi văn phòng") |
| Table | Khu HR: header dính khi cuộn; bảng công có cột đầu cố định |
| Form | Nhãn phía trên ô; lỗi dưới ô màu destructive; ngày bằng `calendar` + `popover` |
| Tabs | Thành tích: Ví · Chuỗi · Hạng; HR Thiết bị: Chờ duyệt · Đang dùng · Ngoại lệ |
| Progress | % đúng giờ trong tháng ở thẻ Chuyên cần — **một thanh duy nhất trên SCR-006**, có vạch 🥈 🥇 💎 tại ngưỡng (PO 17/11: thẻ Chuỗi 🔥 không có thanh — hai khái niệm khác hình dạng để khỏi nhầm) |
| AlertDialog | Từ chối (bắt buộc lý do), thu hồi thiết bị, khai báo sự cố, xác nhận đổi quà |
| Toast | `sonner`, phía trên trên mobile (không che thanh dưới), 4 giây |

## 6. Interaction Patterns

| Pattern | Convention |
|---|---|
| Trang Chấm công (SCR-002) | Trên cùng: lời chào ngắn + giờ hiện tại lớn; thẻ "Hôm nay"; nút Chấm duy nhất (tự đổi Chấm vào ↔ Chấm ra); dưới: dải 🔥 chuỗi + lịch T2–T6 hai tuần |
| Luồng chấm | Bấm → trạng thái "Đang kiểm tra Wi-Fi…" → hộp thoại vân tay của hệ điều hành → "Đang ghi nhận…" (khoá nút) → SCR-003. Không cập nhật lạc quan: chỉ hiện biên nhận khi server trả `ok` |
| List page (khu HR) | Tiêu đề + nút chính → thanh lọc (trạng thái, tên, tháng) → bảng / danh sách → `Pagination` 20 dòng |
| **Phân trang (bắt buộc cho mọi danh sách — PO 17/11)** | Mọi danh sách **có thể dài ra theo thời gian / số người** phải phân trang, không cắt cứng `take: N`. **Cách làm:** trang trên URL `?page=N` (link chia sẻ được, Back giữ trang), giữ nguyên tham số lọc; đổi bộ lọc / tìm / tab → về trang 1; trang vượt → trang cuối. **Cỡ trang:** app nhân viên 10 dòng, khu quản lý 20 dòng, bảng công 30 người (`PAGE_SIZE` ở `lib/pagination.ts`). **Giao diện:** component `Pagination` (`components/pagination.tsx`) đặt ngay dưới danh sách, trong cùng thẻ: ‹ 1 … 4 5 6 … 12 › (ô 40px, trang hiện tại nền `primary`) + dòng "21–30 trong 112 {đơn vị}"; một trang thì chỉ dòng tổng hoặc ẩn (`hideSingle`); link không cuộn lên đầu trang (`scroll={false}`, có `#neo` khi danh sách nằm giữa trang). Danh sách lọc tại trình duyệt (state) dùng `onPage` thay `href`. **Ngoại lệ:** danh sách có giới hạn tự nhiên ≤ ~30 dòng (dải IP, lịch lễ một năm, kho lời chúc, danh mục công ty / phòng ban / vị trí, top món ở báo cáo) không phân trang; danh sách xem để vinh danh (SCR-026) dùng "Xem thêm" 12 tên mỗi lần; danh mục quà nhân viên (SCR-010) dùng tìm + chip lọc |
| Bản đồ phân trang (17/11) | SCR-006 lịch sử điểm 10 · SCR-007 chi tiết từng ngày 10 (`#chi-tiet`) · SCR-008 đơn của tôi 10 · SCR-011 thiết bị chờ / đang dùng 20, ngoại lệ 20 · SCR-012 đơn chờ duyệt / đã xử lý 20 · SCR-014 sự cố 20, báo lỗi 20 · SCR-015 bảng công 30 người (Excel vẫn đủ) · SCR-016 lịch sử điểm 10 · SCR-018 người dùng 20 · SCR-020 nhật ký 20 · SCR-021 danh mục món 20 (state) · SCR-022 phiếu đã giao hôm nay 20 · SCR-024 nhân viên 20 · SCR-026 "Xem thêm" 12 |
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
| Đọc lời chúc (SCR-003) | PO 18/11 (M12-08): sau chấm vào / ra, máy đọc lời chúc bằng giọng tiếng Việt có sẵn (bật mặc định); nút loa 44px cạnh lời chúc để tắt / bật và nghe lại, nhớ theo máy; lần vào không đọc số điểm hộp; máy không có giọng tiếng Việt → ẩn nút, im lặng |
| 🔥 Chuỗi | **Hai khái niệm, hai tên cố định trên mọi màn hình** (PO 17/11, quy tắc v2): **Chuỗi 🔥** = đếm ngày đúng giờ *liên tiếp*, cộng điểm từng ngày; **Chuyên cần tháng** = *% đúng giờ* cả tháng, cộng khi chốt. Thẻ Chuỗi: ngọn lửa + số ngày lớn + "ngày đúng giờ liên tiếp"; **chưa bắt đầu** (< 3 ngày): lửa + số màu xám, một dòng "Đúng giờ thêm **N** ngày để bắt đầu chuỗi 🔥 · rồi +10 điểm mỗi ngày"; **đã bắt đầu**: lửa cam (tô nhạt) + số cam, một dòng "**+10** điểm mỗi ngày · Mốc 15: **+150** (còn 3)" — không thêm câu giải thích; **không thanh tiến độ**; dải T2–T7 hai tuần, **ô tròn 32px nền trung tính** (PO 17/11 lần 3 — hạn chế cam, tránh chói mắt): emoji 🔥 = đúng giờ, 🔥 mờ = giữ chuỗi (phép, lễ, công tác); số ngày chuỗi chỉ ở tooltip, không hiện trong ô; ✓ **xanh lá** (`success`) = đã chấm nhưng chuỗi bắt đầu lại; "–" viền đứt = chưa chấm; trống viền đứt = chưa tới; hôm nay viền `primary`. **Không dùng ✕**. Chú giải một dòng dưới dải |
| Hạng tháng | Thẻ **Chuyên cần tháng N** (PO 17/11 lần 8 — người dùng không cần biết 70 / 80 / 90%, chỉ cần **đã đạt hay chưa** và **cuối tháng được cộng bao nhiêu**): dòng nhỏ 🏆 "Chuyên cần tháng N" + nút (i) mở sheet quy cách (ngưỡng % chỉ ở đây); **hạng hiện tại** chữ lớn bên trái (chưa đạt: "Chưa có hạng") + "**95%** đúng giờ" bên phải; **một thanh liền** 8px màu `--reward` với **3 mốc tròn 🥈 🥇 💎 cách đều** (1/3 · 2/3 · cuối thanh — không đặt theo % thật vì 70 / 80 / 90% dồn cục), đoạn giữa hai mốc chạy theo % từ ngưỡng dưới tới ngưỡng trên; mốc đã đạt viền `reward`, emoji màu; mốc đang giữ to hơn; chưa đạt viền xám, emoji xám mờ; tên hạng 11px dưới mốc. **Một câu**: lên được hạng cao hơn → "Đúng giờ thêm **N** ngày → 🥇 **+120 điểm** cuối tháng"; đang giữ hạng → "Giữ tới cuối tháng → **+200 điểm**, cộng một lần khi chốt" (hết chỗ lỡ: "· đừng lỡ ngày nào nhé"). Không badge "Tạm tính", không ô từng hạng. Tháng đã chốt: một dòng dưới đường kẻ "Đã chốt tháng N: 🥇 Vàng · +120 điểm" |
| Vinh danh tháng (SCR-026) | PO 17/11 lần 6 (kiểu danh bạ lần 5 quá đơn giản, thiếu trang trọng): **bản ghi nhận chính thức** — trang trọng nhờ chữ và khoảng trắng, vẫn **không** băng màu, icon trong vòng tròn, chữ hoa giãn, căn giữa, vàng kim, huy hiệu trên tên. Mỗi tháng một thẻ căn trái (`rounded-xl border`), ba phần ngăn bằng đường kẻ: (1) đầu thẻ — dòng nhỏ chữ `primary` "Vinh danh chuyên cần" + badge `outline` "Tạm tính" (đã chốt: `success` "Đã chốt"), tháng chữ 24px đậm "Tháng 11/2026", một câu ghi nhận nêu tiêu chí, ngưỡng đọc từ quy tắc của tháng ("Những đồng nghiệp đang đạt từ 90% ngày đúng giờ. Danh sách chính thức sau khi chốt tháng." / đã chốt: "Ghi nhận những đồng nghiệp đạt từ 90% ngày đúng giờ trong tháng."); (2) hàng số liệu hai ô ngăn đường dọc: "Đạt 💎 Kim cương · **41** người" · "Cập nhật đến **17/11**" (đã chốt: "Trạng thái · **Đã cộng điểm**"); (3) ô tìm (không dấu được) khi > 12 người + **danh sách một cột** (PO 17/11: hai cột khó đọc), ngăn bằng đường kẻ — chữ viết tắt trong vòng tròn `primary` nhạt 36px · họ tên 15px đậm (**không cắt chữ**) · phòng ban dòng dưới chữ phụ; dòng của mình nền `primary/10` + "Bạn · phòng ban"; nút `outline` "Xem thêm 12 người · còn N" / "Thu gọn"; "Và N người chọn ẩn tên." Dưới thẻ một dòng nhỏ căn giữa "Không xếp hạng — tên xếp theo ABC." rồi nút `ghost` ẩn / hiện tên. Không thứ hạng, không số liệu từng người |
| Trang Tôi (SCR-009) | PO 17/11: đầu trang = `HonorAvatar` 64px (vòng `primary` + dấu `BadgeCheck` khi đang giữ Kim cương tháng này hoặc tháng đã chốt gần nhất là Kim cương; thường: nền `primary` nhạt) + tên + **🔥 + số chuỗi ngay sau tên** (kiểu streak mạng xã hội — lửa `Flame` tô `reward` 20px + số 18px đậm màu `reward`; chỉ khi chuỗi đã bắt đầu ≥ 3 ngày; chạm → SCR-006) + badge vị trí (+ badge vai trò đặc biệt) + "Phòng ban · Công ty"; có vinh danh thì thêm link chữ `primary` "Được vinh danh chuyên cần tháng này ›" (không thêm icon thứ hai). Thông tin công việc ở SCR-027 `/me/work`. **Avatar đầu trang Chấm công (SCR-002) đồng bộ**: cùng `HonorAvatar` cỡ 40px, cùng chữ viết tắt (`initialsOf` — hai chữ đầu của hai từ cuối họ tên) và cùng điều kiện vinh danh |
| Thẻ số dư (SCR-006) + Quy tắc tính điểm (SCR-028) | PO 17/11: thẻ số dư chỉ **một con số** (bỏ ô "Khả dụng để đổi quà" trùng số dư); có phiếu đang giữ thì thêm dòng nhỏ "Đang giữ X cho phiếu đổi quà · còn dùng được Y"; góc phải link `primary` "Quy tắc tính điểm ›"; nút `outline` **nền trắng viền xám nhạt** (`border-foreground/20!` — ghi đè `border-transparent` của nút gốc, chữ xám `muted-foreground`, không icon, cao 44px) "Đổi quà Solace" — rõ là nút nhưng không lấn át số dư. SCR-028: mỗi nguồn điểm một thẻ (icon tròn `primary` nhạt + tên + một câu) + bảng mức điểm hai cột + một dòng lưu ý: Hộp quà · Dư công · Chuỗi · Hạng tháng · Đổi quà · Giới hạn chung; số liệu đọc từ bộ quy tắc đang áp dụng |
| Thống kê kỳ công (SCR-002) | PO 17/11: thẻ gọn dưới thẻ 🔥 — dòng nhỏ "Kỳ công 28/10 – 27/11" + link "Lịch công ›"; một hàng 4 ô ngăn bằng đường dọc: **Giờ làm** · **Công** · **Thiếu công** (> 0 `warning`, = 0 `success`) · **Phép YYYY** (ngày nghỉ phép đã duyệt trong năm). Số 20px đậm, nhãn 11px. Số dư phép năm chưa hiện tới khi HR chốt số ngày phép (Q-06, FR-049) |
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
| Excel bảng công | 2 sheet "Bảng công", "Chi tiết" theo PROPOSAL Phụ lục A.13; tên file `bang-cong-ky-YYYY-MM.xlsx`; số dùng định dạng Việt Nam; dòng đầu ghi tháng và thời điểm xuất; cột tổng ở "Bảng công" là công thức `SUMIFS` theo Email trên các cột số tô vàng của "Chi tiết" (sửa ở "Chi tiết" thì tổng tự tính lại) |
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
| 1.0 | 2026-11-17 | Thêm SCR-026 Vinh danh tháng (FR-051): lối vào từ SCR-006, quy cách §9.2 — không xếp hạng, tự ẩn tên | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO: SCR-026 trang trọng, ít chữ, `HonorAvatar`; SCR-009 đầu trang vị trí · phòng ban · công ty + khung avatar vinh danh, tách SCR-027 Thông tin công việc; dải 🔥 bỏ ✕ (🔥 đúng giờ, ✓ đã chấm, ● giữ, vòng trống không chấm) | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO lần 2: SCR-026 "Bảng vàng chuyên cần" + token `--honor`; `HonorAvatar` viền vàng kim + `Gem`; dải 🔥 ô tròn kèm số chuỗi, ✓ xanh lá, "–" chưa chấm; SCR-002 thẻ thống kê kỳ công | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO lần 3: dải 🔥 nền trung tính, emoji 🔥 không số; giảm cam ở thẻ hạng; SCR-009 bỏ kim cương trùng; SCR-026 "Xem thêm" 12 tên mỗi lần | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | PO: **phân trang bắt buộc cho mọi danh sách** (§6, component `Pagination`, `lib/pagination.ts`); SCR-026 bỏ "bảng vàng" + token `--honor`, đổi sang màu chủ đạo (đầu khối `primary`, `Award`, avatar `BadgeCheck`) | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO: thẻ số dư một con số + link "Quy tắc tính điểm", nút Đổi quà Solace thành nút chính; thêm SCR-028 | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO: nút "Đổi quà Solace" nền trắng viền xám nhạt, chữ xám, không icon; badge `success` sáng hơn (nền 10%, viền 30%, icon xanh lá) | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO lần 5: SCR-026 kiểu danh bạ doanh nghiệp — bỏ băng màu `primary`, icon `Award`, chữ hoa giãn, nhóm phòng ban; danh sách phẳng ABC + phòng ban bên phải | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO lần 6: SCR-026 thành bản ghi nhận chính thức (đầu thẻ + câu tiêu chí, hàng số liệu, lưới tên hai cột không cắt chữ); SCR-006 gọn — thẻ 🔥 bỏ thanh tiến độ và badge, thẻ hạng bỏ bậc thang / mốc / nhãn đầu-cuối tháng, còn một thanh và một câu việc cần làm | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Góp ý PO lần 7: SCR-026 danh sách một cột; avatar SCR-002 dùng `HonorAvatar` như SCR-009; câu thưởng chuỗi và thưởng hạng cùng mẫu "Thưởng <khoản>: +X điểm <khi nào> · <điều kiện>" | Nguyễn Minh Thuận (PO) |
| 1.0 | 2026-11-17 | Quy tắc điểm v2 (BRD 1.6): tách bạch **Chuỗi 🔥** (đếm ngày, xám khi chưa bắt đầu, "+10 điểm mỗi ngày · Mốc N") và **Chuyên cần tháng** (% đúng giờ + một thanh có vạch 🥈 🥇 💎 tại 70 / 80 / 90%, một câu "được lỡ tối đa N ngày"); 🔥 + số chuỗi sau tên ở SCR-009; tiêu chí SCR-026 theo ngưỡng của tháng; biên nhận: ngày thường "+10 điểm chuỗi", ngày mốc mới chúc mừng to | Nguyễn Minh Thuận (PO) |
| 1.1 | 2026-11-18 | Phase demo (BRD 1.8): SCR-001 form email + mật khẩu + hộp "Fado SSO mở ở bản chính thức"; SCR-018 thành Người dùng (tạo, khoá, đặt lại mật khẩu); SCR-030 Vai trò & quyền; SCR-019 chỉ Wi-Fi văn phòng; SCR-031 (HR) lịch, nội quy, lời chúc; SCR-029 (HR) cấu hình hộp quà; SCR-024 phân công nhiều công ty; SCR-025 thêm công ty mẹ, bộ phận, nơi làm việc; SCR-027 thẻ "Công việc & tổ chức" theo mẫu PO; Quản lý Solace → Nhân viên Solace | Nguyễn Minh Thuận (PO) |
