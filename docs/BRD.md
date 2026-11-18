---
title: BRD — Fado Attendance (Ứng dụng chấm công vui vẻ)
version: 1.8
status: Baseline
scale: L (vượt ngưỡng L — 39 yêu cầu, 7 module)
feasibility: "Phase 1: 65% · Vàng — Toàn bộ: 75% · Xanh"
requester: Nguyễn Minh Thuận — Admin hệ thống (đồng thời là nhân viên chấm công)
source_proposal: "PROPOSAL.md v1.0 — Verified 2026-11-12 bởi Nguyễn Minh Thuận (Technical Supporter)"
created: 2026-11-12
updated: 2026-11-18
standard: FDVC-S04
---

# BRD — Fado Attendance

## PHẦN 1. ĐẶC TẢ YÊU CẦU DỰ ÁN

### 1.1 Introduction — Giới thiệu tài liệu
- **Mục đích tài liệu:** BRD đặc tả yêu cầu nghiệp vụ của Fado Attendance — web app PWA chấm công kèm cơ chế tạo hào hứng — làm cơ sở cho thiết kế hệ thống, kiểm thử và nghiệm thu.
- **Phạm vi tài liệu:** toàn bộ 39 yêu cầu của PROPOSAL v1.0. Phase 0–5 (trong hạn 1 tuần) đặc tả đầy đủ; phần "Sau hạn" chỉ ở mức danh sách UC, FR, BR chính.

| Mục | Nội dung |
|---|---|
| Người yêu cầu | Nguyễn Minh Thuận — Admin hệ thống, kiêm người thực hiện, đầu mối HR |
| Tài liệu nguồn | PROPOSAL v1.0 (Verified 2026-11-12), PROJECT_CHARTER v1.0 (Approved 2026-11-12) |
| Người duyệt / stakeholder chính | BOD (Sponsor) — hiện ủy quyền quyết định cho Nguyễn Minh Thuận; Nguyễn Minh Thuận (Technical Supporter) |
| Mốc thời gian | Bắt đầu 16:50 T4 11/11/2026 → hạn 16:50 T4 18/11/2026; dùng thử từ chiều T6 13/11; toàn công ty dùng từ sáng T2 16/11 |
| Quy mô | L — 39 yêu cầu, 7 module, 5 vai trò, dữ liệu cá nhân (ảnh selfie), 1 tích hợp (Telegram), luồng duyệt và kinh tế điểm |
| Khả năng làm được bằng vibecode | Phase 1: 65% (🟡 Vàng) · Toàn bộ: 75% (🟢 Xanh) — nhiều hạng mục mức B (Passkey, IP, công thức điểm) cần Technical Supporter rà; chi tiết ở 6.6 |

### 1.2 Business Background — Bối cảnh nghiệp vụ
- **Bối cảnh & lý do thực hiện lúc này:** Fado có khoảng 50–100 nhân viên làm việc tại văn phòng 6 tầng, dùng Wi-Fi công ty có IP public tĩnh. HR đang chấm công bằng **máy chấm công, máy hay lỗi**, phải sửa dữ liệu tay. Công ty muốn thay bằng một hệ thống chấm công **khó gian lận** (chấm hộ, chấm từ xa) và biến việc chấm công thành thói quen **được mong chờ**, qua lời chúc, điểm thưởng, chuỗi đúng giờ và đổi điểm lấy đồ ăn uống ở quầy Solace — đồng thời không tạo lỗ hổng chi phí quà tặng.
- **Hậu quả nếu không làm:** tiếp tục mất hoặc thiếu dữ liệu công do máy lỗi; HR sửa tay; không có cơ chế chống chấm hộ; không có động lực đi đúng giờ.
- **Hồ sơ dự án:** Phạm vi sử dụng **Nội bộ** · Loại sản phẩm **Web app PWA** (tên miền `attendance.fadoai.com`) · Loại hệ thống **Chấm công & nhân sự cơ bản + Quy trình phê duyệt + Gamification (điểm thưởng, đổi quà)**.

### 1.3 Business Objectives — Mục tiêu kinh doanh
| ID | Mục tiêu | Chỉ số đo (MOV) | Hiện tại | Mục tiêu | Đo khi nào | Giải quyết |
|---|---|---|---|---|---|---|
| BO-01 | Mọi nhân viên chấm công qua ứng dụng, bảng công tự tính | % nhân viên dùng; % ngày công phải bù công | [Chưa xác nhận] | 100% dùng; ≤ 3% ngày phải bù công [Giả định A-02] | 1 tháng sau 16/11 | PP-01 |
| BO-02 | Giảm thời gian HR tổng hợp bảng công | Giờ HR tổng hợp mỗi tháng | [Chưa xác nhận — Q-04] | ≤ 1 giờ/tháng [Giả định A-02] | Kỳ chốt công đầu tiên (tháng 12/2026) | PP-01, PP-04 |
| BO-03 | Mọi lần chấm có bằng chứng; bất thường được xử lý | % lần chấm có chữ ký Passkey + IP; % cờ được xử lý trong 3 ngày làm việc | [Chưa xác nhận] | 100% · 100% [Giả định A-02] | Hằng tháng | PP-02 |
| BO-04 | Tăng tỉ lệ đi làm đúng giờ | % ngày Đúng giờ / ngày phải đi làm | [Chưa xác nhận — Q-04] | Tăng [Chưa xác nhận] điểm % | 3 tháng sau khi bật điểm thưởng | PP-03 |
| BO-05 | Nhân viên thấy chấm công "vui" | Điểm khảo sát; % nhân viên đổi quà ≥ 1 lần/tháng | Chưa đo | ≥ 4/5; ≥ 70% [Giả định A-02] | 2 tháng sau khi mở đổi quà | PP-03 |
| BO-06 | Chi phí quà nằm trong ngân sách | Chi phí quà quy ra tiền / ngân sách tháng | Chưa có | ≤ 100% ngân sách (mặc định ~4–5 triệu đ/tháng, cấu hình được) | Hằng tháng | PP-05 |

### 1.4 Stakeholders & Actors — Các bên liên quan
| Bên liên quan | Vai trò với dự án | Quyền quyết định |
|---|---|---|
| BOD | Sponsor; hiện ủy quyền cho Nguyễn Minh Thuận | Phê duyệt Charter, ngân sách, nghiệm thu cuối |
| Nguyễn Minh Thuận | Người yêu cầu (Product Owner), người thực hiện, Technical Supporter, đầu mối HR, Admin | Nghiệp vụ, ưu tiên, kỹ thuật, phát hành |
| IT văn phòng | IP tĩnh, Wi-Fi, VPN (REQ-37) | Hạ tầng mạng văn phòng |
| Quầy Solace | Xác nhận đổi quà (Phase 4) | Danh mục, tình trạng còn/hết |

| Nhóm người dùng | Số lượng | Việc chính | Mức quen công nghệ |
|---|---|---|---|
| Nhân viên | 50–100 | Chấm vào/ra, xem điểm, chuỗi, tạo đơn, đổi quà | Dùng điện thoại hằng ngày |
| HR | Nhóm HR (nhiều người cùng vai trò; hiện là Nguyễn Minh Thuận) | Onboarding nhân viên (công ty, phòng ban, vị trí, manager), danh mục tổ chức, duyệt thiết bị, khai báo sự cố, giờ làm việc, bảng công, xuất Excel, điều chỉnh điểm | Cao |
| Admin hệ thống | 1 | Gán vai trò, lịch, IP, quy tắc điểm, nội quy, ngân sách quà, nhật ký | Cao |
| BOD (người dùng) | Ban giám đốc | Không chấm công; xem bảng công và báo cáo chi phí quà; có thể là manager duyệt đơn | Trung bình |
| Quản lý Solace | [Chưa xác nhận — Q-03] | Danh mục món, Còn / Tạm hết, xác nhận phiếu đổi quà, xem báo cáo chi phí quà | Trung bình |
| Manager (quản lý trực tiếp) | Bất kỳ ai được HR chọn làm manager của ít nhất một nhân viên — không phải vai trò (REQ-38, trong hạn từ 16/11/2026) | Duyệt đơn của nhân viên mình trước ngày chốt công 27 | Dùng điện thoại hằng ngày |

### 1.5 Project Scope — Phạm vi dự án
- **Trong phạm vi (trong hạn 1 tuần):** đăng nhập SSO, vai trò, PWA, nhật ký; đăng ký thiết bị Passkey + HR duyệt + ngoại lệ thiết bị + khóa thiết bị bổ sung; chấm vào/ra trên điện thoại khi dùng Wi-Fi văn phòng; tự tính công (giờ linh hoạt, nửa ngày); lịch lễ; 4 tiêu chí vui (lời chúc, điểm dư công, điểm ngẫu nhiên, chuỗi đúng giờ + hạng tháng); ví điểm; quy tắc điểm cấu hình được có giới hạn cứng; selfie; nội quy & điều khoản dữ liệu; đơn bù công (kể cả khi quên / hỏng máy), nghỉ phép (cả/nửa ngày), công tác — **quản lý trực tiếp duyệt** (HR gán quản lý, chức vụ khi onboarding — bản gọn, 16/11/2026); khai báo sự cố; bảng công + Excel. **Mục tiêu mở rộng:** Telegram (biên nhận, chúc mừng, báo việc cho HR), đổi quà Solace.
- **Ngoài phạm vi (người yêu cầu đã xác nhận không cần):** đối chiếu khuôn mặt 1:1 (InsightFace/MediaPipe), thử thách liveness quay đầu/chớp mắt; tính công Thứ 7, Chủ nhật, ngày lễ; app cài từ cửa hàng ứng dụng; **chấm công qua Telegram** (bot hoặc Mini App); trả thêm tiền khi đổi quà thiếu điểm; dư công cộng dồn để bù ngày thiếu giờ.
- **Phase sau (sau hạn, 19/11 → 30/11 và sau đó):** phát hiện bất thường, màn hình cấu hình điểm, kiosk QR (6 tầng), GPS phụ, nhắc nhở và vinh danh nhóm qua Telegram, phòng ban, quản lý xem công của nhóm, số dư phép năm, hạn dùng điểm, so trùng selfie, chặn proxy/tách Wi-Fi (IT).

**Lộ trình phase**
| Phase | Chức năng | Thời gian | Điều kiện bắt đầu | Ghi chú |
|---|---|---|---|---|
| 0 — Khởi tạo | FR-001 → FR-004 | T4 11/11 tối | BRD Draft, tên miền đã có | Deploy khung lên Coolify ngay |
| 1 — Chấm công + Passkey + 4 tiêu chí vui | FR-005 → FR-020 | T5 12/11 → T7 14/11 | Phase 0 deploy; Q-17 (IP) trước khi dùng thử | Dùng thử chiều 13/11; Passkey làm đầu tiên |
| 2 — Bằng chứng & sửa sai | FR-021 → FR-029 | CN 15/11 | Phase 1 chạy | Trước khi cả công ty dùng 16/11 |
| 2+ — Telegram *(mở rộng)* | FR-030 → FR-032 | CN 15/11 | Q-19 | Cắt sau Phase 4 nếu trễ |
| 3 — Đơn từ & bảng công | FR-033 → FR-037 | T2 16/11 | Phase 2 | |
| 3+ — Telegram cho HR *(mở rộng)* | FR-038 | T2 16/11 | FR-030 | |
| 4 — Đổi quà Solace *(mở rộng)* | FR-039 → FR-041 | T3 17/11 | Q-03 (người đứng quầy) | Cắt đầu tiên nếu trễ |
| 5 — Ổn định & phát hành | — | T4 18/11 → 16:50 | | UAT, phát hành chính thức |
| 5+ — Demo (PO 18/11) | FR-054 → FR-057, FR-020 (HR cấu hình hộp quà), seed dữ liệu demo | T4 18/11 | Bản phát hành 18/11 | Đăng nhập email + mật khẩu tạm cho demo; Fado SSO bật ở Phase chính thức (ADR-018) |
| 6 — PWA & deploy | M0-06 PWA, M0-05 deploy Coolify | 19/11 → | Phase 5+ chốt docs | Sau đó dùng chính thức: tắt mật khẩu, chỉ Fado SSO |
| Sau hạn | FR-042 → FR-050 | 19/11 → | | FR-018 chốt tháng phải chạy đúng ngày 01/12 |

### 1.6 AS-IS Business Process — Quy trình hiện tại
| Bước | Ai làm | Công việc | Công cụ | Thời gian / tần suất |
|---|---|---|---|---|
| 1 | Nhân viên | Chấm công khi vào và ra | Máy chấm công | Mỗi ngày làm việc |
| 2 | HR | Lấy dữ liệu từ máy, sửa các ngày máy lỗi hoặc thiếu dữ liệu | Máy chấm công + sửa tay | [Chưa xác nhận — Q-04] |
| 3 | Nhân viên → HR | Báo nghỉ phép, quên chấm, đi công tác | [Chưa xác nhận] | Khi phát sinh |
| 4 | HR | Tổng hợp bảng công tháng để tính lương | [Chưa xác nhận] | Mỗi tháng, [Chưa xác nhận] giờ |
| 5 | — | Không có cơ chế thưởng cho đúng giờ, không có kiểm chứng chống chấm hộ | — | — |

### 1.7 Business Problems / Pain Points
| ID | Vấn đề | Ở bước AS-IS | Ảnh hưởng |
|---|---|---|---|
| PP-01 | Cần ghi nhận giờ vào/ra chính xác, tự tính đủ/thiếu công theo giờ linh hoạt; máy chấm công hiện tại hay lỗi | 1, 2, 4 | Mất/thiếu dữ liệu công, HR sửa tay; số lần lỗi, giờ xử lý [Chưa xác nhận — Q-04] |
| PP-02 | Rủi ro gian lận: chấm hộ, chấm từ xa (ảnh QR, VPN, điều khiển máy từ xa), nhiều tài khoản một máy | 1, 5 | Trả công cho giờ không làm, mất công bằng [Chưa xác nhận số vụ] |
| PP-03 | Chấm công nhàm chán, không có động lực đúng giờ | 1, 5 | Tỉ lệ đi muộn, quên chấm [Chưa xác nhận] |
| PP-04 | Đơn nghỉ phép, bù công, công tác chưa có nơi tạo – duyệt – ghi vào công | 3 | Đơn thất lạc, công tháng sai [Chưa xác nhận] |
| PP-05 | Điểm thưởng có thể thành lỗ hổng kinh tế nếu điểm rẻ hoặc dễ "cày" | — (rủi ro của giải pháp mới) | Chi phí quà vượt kiểm soát; nhân viên lách luật lấy điểm |

### 1.8 TO-BE Business Process — Quy trình mong muốn
| Bước | Ai làm | Công việc | Hệ thống hỗ trợ (UC) | Thay đổi so với AS-IS |
|---|---|---|---|---|
| 1 | Nhân viên, HR | Đăng ký điện thoại một lần bằng Passkey; HR đối chiếu và duyệt trực tiếp | UC-002 | Mới: gắn mỗi người một thiết bị |
| 2 | Nhân viên | Mỗi sáng: mở app trên Wi-Fi văn phòng → mở khóa vân tay/FaceID → (selfie) → nhận lời chúc, mở hộp điểm, xem chuỗi | UC-003 | Thay máy chấm công; thêm phần thưởng tức thì |
| 3 | Nhân viên | Khi về: chấm ra → nhận lời tạm biệt, điểm dư công, điểm treo được cộng | UC-004 | Thêm ghi nhận dư công |
| 4 | Hệ thống | Tự tính công, chuỗi, hạng tháng; chốt hạng đầu tháng | UC-005, UC-006 | Thay tổng hợp tay |
| 5 | Nhân viên → Quản lý trực tiếp | Tạo đơn bù công / nghỉ phép / công tác trong app; quản lý trực tiếp duyệt (HR không duyệt đơn — 16/11/2026); công và chuỗi tự tính lại | UC-010, UC-015, UC-016, UC-023 | Có nơi tạo – duyệt – lưu; người hiểu việc của nhân viên duyệt |
| 6 | HR | Khai báo sự cố khi hệ thống lỗi; người quên / hỏng máy tạo đơn bù công, quản lý trực tiếp duyệt (không có chấm hộ — bỏ 16/11/2026) | UC-010, UC-012 | Có phương án khi thiết bị/hệ thống lỗi |
| 7 | HR | Xem bảng công tháng, xuất Excel tính lương | UC-017 | Thay tổng hợp tay |
| 8 | Nhân viên, quầy Solace | Đổi điểm lấy đồ ăn uống bằng phiếu QR; quầy xác nhận | UC-018 | Mới (Phase 4) |
| 9 | Nhân viên, HR | Nhận biên nhận, chúc mừng, việc cần duyệt qua Telegram | UC-014 | Mới (mở rộng) |

### 1.9 Gap Analysis — Phân tích khác biệt
| # | AS-IS | TO-BE | Cách đóng gap | Giải quyết |
|---|---|---|---|---|
| G-01 | Máy chấm công hay lỗi, HR sửa tay | Chấm trên điện thoại, tự tính công, có xử lý sự cố | Hệ thống: UC-003, UC-004, UC-005, UC-012 | PP-01, BO-01 |
| G-02 | HR tổng hợp bảng công tay | Bảng công tháng + Excel tự động | Hệ thống: UC-017 | PP-01, BO-02 |
| G-03 | Không chống chấm hộ / chấm từ xa | Passkey + khóa thiết bị + IP văn phòng + selfie + nội quy + mạng IT | Hệ thống: UC-002, UC-003; quy trình: nội quy (FR-024); hạ tầng: C-05 | PP-02, BO-03 |
| G-04 | Không có động lực đúng giờ | Lời chúc, hộp điểm, dư công, chuỗi, hạng tháng, đổi quà | Hệ thống: UC-003 → UC-007, UC-018 | PP-03, BO-04, BO-05 |
| G-05 | Đơn từ không có nơi quản lý | Đơn trong app, duyệt, tính lại công | Hệ thống: UC-010, UC-015, UC-016 | PP-04, BO-02 |
| G-06 | Chưa có kiểm soát chi phí thưởng | Giới hạn cứng, trần tháng, ngân sách, báo cáo | Hệ thống: FR-020, FR-041; BR-016, BR-030 | PP-05, BO-06 |

## PHẦN 2. BUSINESS REQUIREMENTS

### 2.1 Actors & Systems

#### 2.1.1 Actors
| Tác nhân | Vai trò & trách nhiệm | Mục đích sử dụng | Quyền hạn & phạm vi thao tác | Xem được dữ liệu của |
|---|---|---|---|---|
| Nhân viên | Mọi người chấm công, kể cả Admin và HR | Chấm công, xem điểm, tạo đơn, đổi quà | Thao tác dữ liệu của chính mình | Chỉ của mình |
| HR | Quản lý nhân sự & công | Tạo tài khoản, onboarding / phân công (công ty, phòng ban, bộ phận, vị trí, quản lý trực tiếp — nhiều công ty được), đánh dấu miễn chấm công; duyệt thiết bị; sự cố; giờ làm việc; lịch nghỉ lễ, nội quy, lời chúc; **cấu hình điểm (hộp quà ngẫu nhiên)**, ngân sách quà; bảng công; xem selfie. **Không duyệt đơn** (16/11/2026) | Mọi nhân viên, **trừ thao tác cho chính mình** (BR-001) | Toàn bộ dữ liệu công |
| Admin hệ thống | Quản trị hệ thống (PO 18/11/2026: **chỉ** Wi-Fi văn phòng, người dùng, vai trò) | Cấu hình Wi-Fi / IP văn phòng; tạo tài khoản, khoá / mở, đặt lại mật khẩu; gán vai trò; vai trò & quyền; xem nhật ký | Không quản lý bảng công, chi phí quà, cấu hình điểm; không tự đổi vai trò / tài khoản của mình (BR-001) | Tài khoản, vai trò, nhật ký |
| BOD | Ban giám đốc | Xem bảng công, báo cáo chi phí quà; **miễn chấm công** (tự bật khi được gán vai trò BOD — PO 18/11/2026) | Chỉ xem | Bảng công (không có selfie), báo cáo chi phí quà |
| Nhân viên Solace (SOLACE_STAFF — đổi lại tên 18/11/2026) | Phục vụ nước tại quầy Solace | Cập nhật món Còn / Tạm hết, danh mục món, xác nhận phiếu đổi nước bằng điểm | Danh mục quà, phiếu đổi quà | Phiếu đổi quà (tên, món) |
| Quản lý trực tiếp (MANAGER) | Duyệt đơn của nhân viên mình (vai trò ngầm định — suy ra từ phân công HR chọn) | Duyệt / từ chối đơn của nhân viên nhận mình là quản lý trực tiếp ở **bất kỳ phân công nào**, trước ngày chốt công 27 | Nhân viên được HR gán cho mình, **trừ đơn của chính mình** (BR-001, BR-034) | Đơn của nhân viên mình |

> **Vai trò ≠ vị trí ≠ manager (16/11/2026, BRD 1.3).** *Vai trò* là nhóm quyền trong hệ thống — **Nhân viên** (User, mặc định cho mọi người), **HR**, **BOD**, **Admin**, **Quản lý Solace** — Admin gán, một người nhiều vai trò, nhiều người cùng một vai trò; quyền của từng vai trò cố định trong hệ thống. *Vị trí* (Trưởng nhóm, Nhân viên, Thực tập sinh… — HR tự thêm) chỉ là chức danh, không cấp quyền. *Manager* không gán tay: ai được HR chọn làm manager của ít nhất một nhân viên thì có quyền duyệt đơn của người đó — bất kể là Nhân viên, HR hay BOD. Vai trò BOD tự động không chấm công.

> **RBAC user → role → permission (18/11/2026, BRD 1.8 — ADR-019).** Quyền là danh mục cố định (VD "Wi-Fi văn phòng", "Cấu hình điểm"); *vai trò* là nhóm quyền lưu trong hệ thống — Admin chọn quyền cho từng vai trò và tạo thêm vai trò mới ở màn hình Vai trò & quyền; người dùng nhận quyền cộng dồn từ mọi vai trò. Vai trò hệ thống: **Nhân viên** (tự có), **Quản lý trực tiếp** (tự có khi là quản lý ở một phân công), **HR**, **BOD**, **Admin**, **Nhân viên Solace**. **Tổ chức nhiều công ty (ADR-020):** Fado Group là công ty mẹ của Micafi, Woka, Proship; một nhân viên có thể thuộc nhiều công ty, nhiều vị trí (mỗi *phân công* = công ty × phòng ban / bộ phận × vị trí × quản lý trực tiếp), đúng một phân công chính. **Miễn chấm công:** BOD (tự động) và người được HR đánh dấu.
| Hệ thống | Tác vụ tự động | Tính công, chuỗi, chốt tháng, gửi thông báo | — | — |

#### 2.1.2 External Systems
| Hệ thống | Mục đích | Dữ liệu | Chiều | Tần suất | Có API? | Đầu mối |
|---|---|---|---|---|---|---|
| Fado SSO | Đăng nhập | Danh tính, email | Vào | Mỗi lần đăng nhập | Có (chuẩn công ty) | Technical Supporter |
| Telegram Bot API | Thông báo (mở rộng) | Tên gọi, giờ, điểm, chuỗi; mã liên kết | Ra (gửi tin) + vào (webhook /start, /stop, nút) | Mỗi lần chấm / sự kiện | Có | Technical Supporter |
| Storage nội bộ (S3-compatible) | Lưu ảnh selfie | Ảnh JPEG ~200 KB | Ra | 1 lần/người/ngày | Có | Technical Supporter |
| Máy chấm công cũ | Chạy song song, dự phòng | — | Không tích hợp (ghép thủ công tháng 11 — Q-23) | — | — | HR |

#### 2.1.3 System Components
| Thành phần | Chức năng | Tác nhân sử dụng |
|---|---|---|
| App nhân viên (PWA, điện thoại) | Chấm công, thành tích, ví, đơn, đổi quà, kết nối Telegram | Nhân viên |
| Màn hình HR (máy tính/điện thoại) | Thiết bị, đơn, sự cố, selfie, bảng công | HR |
| Màn hình Admin | Người dùng, lịch, IP, quy tắc điểm, lời chúc, nhật ký | Admin |
| Màn hình quầy Solace | Quét/xác nhận phiếu, cập nhật món | Quản lý Solace |
| Bot Telegram | Biên nhận, chúc mừng, báo việc | Nhân viên, HR, quầy |

### 2.2 Use Case

#### 2.2.1 Use Case List
| ID | Tên Use Case | Actor | FR liên quan | Ưu tiên | Phase |
|---|---|---|---|---|---|
| UC-001 | Đăng nhập & quản lý người dùng | Nhân viên, Admin | FR-001, FR-002, FR-003 | P0 | 0 |
| UC-002 | Đăng ký & duyệt thiết bị | Nhân viên, HR | FR-005, FR-006, FR-007, FR-021, FR-024 | P0 | 1, 2 |
| UC-003 | Chấm công vào | Nhân viên | FR-008, FR-010, FR-013, FR-014, FR-022 | P0 | 1, 2 |
| UC-004 | Chấm công ra | Nhân viên | FR-009, FR-010, FR-013, FR-015 | P0 | 1 |
| UC-005 | Tính công & thành tích ngày | Hệ thống | FR-011, FR-016, FR-017 | P0 | 1 |
| UC-006 | Chốt tháng | Hệ thống | FR-018 | P0 | 1 |
| UC-007 | Xem ví điểm & thành tích | Nhân viên | FR-019, FR-016, FR-017, FR-051 | P0 | 1 |
| UC-008 | Quản trị lịch, IP, quy tắc điểm, lời chúc | Admin | FR-012, FR-010, FR-020, FR-013 | P0 | 1 |
| UC-009 | Xem nhật ký thao tác | Admin | FR-004 | P0 | 0 |
| UC-010 | Đơn bù công | Nhân viên, Quản lý trực tiếp | FR-025, FR-026 | P0 | 2 |
| UC-011 | ~~HR chấm hộ~~ — **Bỏ 16/11/2026** (thay bằng UC-010 đơn bù công) | — | ~~FR-027~~ | — | — |
| UC-012 | Khai báo sự cố & báo lỗi chấm công | HR, Nhân viên | FR-028, FR-029 | P0 | 2 |
| UC-013 | HR xem selfie | HR | FR-023 | P0 | 2 |
| UC-014 | Kết nối & nhận thông báo Telegram | Nhân viên, HR, quầy Solace | FR-030, FR-031, FR-032, FR-038 | P1 | 2+, 3+ |
| UC-015 | Đơn nghỉ phép | Nhân viên, Quản lý trực tiếp | FR-033, FR-026 | P0 | 3 |
| UC-016 | Đơn công tác | Nhân viên, Quản lý trực tiếp | FR-034, FR-026 | P0 | 3 |
| UC-017 | Xem lịch công, bảng công, xuất Excel | Nhân viên, HR | FR-035, FR-036, FR-037 | P0 | 3 |
| UC-018 | Đổi quà Solace | Nhân viên, Quản lý Solace, HR, Admin, BOD (báo cáo) | FR-039, FR-040, FR-041 | P1 | 4 |
| UC-019 | Phát hiện & xử lý bất thường | Hệ thống, HR | FR-042 | P2 | Sau hạn |
| UC-020 | Cấu hình điểm trên màn hình | Admin | FR-043 | P2 | Sau hạn |
| UC-021 | Chấm công có QR kiosk + GPS phụ | Nhân viên | FR-044, FR-045 | P2 | Sau hạn |
| UC-022 | Nhắc nhở & vinh danh qua Telegram | Hệ thống | FR-046, FR-047 | P2 | Sau hạn |
| UC-023 | Onboarding nhân viên (công ty, phòng ban, vị trí, manager) & manager duyệt đơn | HR, Manager | FR-048, FR-026 | P0 | Trong hạn (đổi 16/11/2026); phòng ban con, manager xem công của nhóm: sau hạn |
| UC-024 | Số dư phép năm & hạn dùng điểm | Nhân viên, HR | FR-049, FR-050 | P2 | Sau hạn |

#### 2.2.2 Use Case Specification

**UC-001 — Đăng nhập & quản lý người dùng**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Nhân viên. Phụ: Admin |
| Preconditions | Người dùng có tài khoản Fado SSO |
| Postconditions | Thành công: có phiên đăng nhập; lần đầu tạo hồ sơ người dùng vai trò Nhân viên [Giả định A-44]. Thất bại: không tạo phiên |
| Truy vết | BO-01 · FR-001, FR-002, FR-003 · BR-001, BR-032 · AC-001 → AC-006 |

*Main Flow:*
1. Nhân viên mở `attendance.fadoai.com` (hoặc app đã cài lên màn hình chính).
2. Hệ thống chuyển sang Fado SSO; nhân viên đăng nhập.
3. Hệ thống đọc hoặc tạo hồ sơ (vai trò Nhân viên), mở màn hình Chấm công; menu hiện theo vai trò.

*Alternative Flow:*
- **A1:** Admin mở "Người dùng" → gán/bỏ vai trò HR, BOD, Admin, Quản lý Solace (mã nhân viên, công ty, phòng ban, vị trí, manager: HR ở FR-048); vai trò BOD tự động "Không chấm công" → ghi nhật ký.
- **A2:** Nhân viên cài app lên màn hình chính (iPhone: Chia sẻ → Thêm vào MH chính; Android: Cài đặt ứng dụng).

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 2 | SSO lỗi hoặc từ chối | "Không đăng nhập được, vui lòng thử lại" | Không tạo phiên |
| E2 | 3 | Hồ sơ đánh dấu "Không chấm công" | Hiện thông báo, không có nút chấm | Không đổi |
| E3 | A1 | Admin tự đổi vai trò của chính mình | Chặn: "Không được tự thay đổi vai trò của mình" | Không đổi; ghi lần thử vào nhật ký |
| E4 | 1 | Mất kết nối Internet | "Không có kết nối — chấm công cần Internet" | Không có thao tác nào được gửi |

**UC-002 — Đăng ký & duyệt thiết bị**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Nhân viên. Phụ: HR |
| Preconditions | Đã đăng nhập, đang dùng điện thoại; từ Phase 2: đã xác nhận nội quy & điều khoản dữ liệu (FR-024) |
| Postconditions | Thành công: thiết bị "Đang dùng", thiết bị cũ (nếu có) "Đã thu hồi". Thất bại: không có thiết bị mới |
| Truy vết | BO-03 · FR-005, FR-006, FR-007, FR-021, FR-024 · BR-001, BR-002, BR-018, BR-019, BR-021 · AC-009 → AC-015, AC-073 → AC-075, AC-081, AC-082 |

*Main Flow:*
1. Nhân viên bấm "Đăng ký thiết bị này".
2. Hệ thống cấp mã thử thách (challenge).
3. Điện thoại yêu cầu vân tay/FaceID và tạo Passkey; từ Phase 2 trình duyệt tạo thêm **khóa thiết bị bổ sung** không xuất ra được (FR-021).
4. Hệ thống lưu thiết bị trạng thái "Chờ duyệt"; HR thấy trong danh sách chờ (và qua Telegram khi có FR-038).
5. HR đối chiếu trực tiếp với nhân viên, bấm "Duyệt".
6. Hệ thống chuyển "Đang dùng", thu hồi thiết bị cũ của người đó, ghi nhật ký.

*Alternative Flow:*
- **A1 (bước 5):** HR từ chối kèm lý do → "Từ chối"; nhân viên thấy lý do.
- **A2:** HR thu hồi thiết bị đang dùng (mất máy, nghỉ việc) → "Đã thu hồi".
- **A3:** Máy không chạy được Passkey → HR bật **ngoại lệ thiết bị** cho người đó (BR-018).

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 3 | Máy/trình duyệt không hỗ trợ Passkey | "Máy chưa hỗ trợ khóa vân tay — liên hệ HR" | Không tạo thiết bị |
| E2 | 3 | Nhân viên hủy vân tay/FaceID | "Bạn đã hủy đăng ký" | Không tạo thiết bị |
| E3 | 5 | HR duyệt thiết bị của chính mình | Chặn (BR-001) | Thiết bị giữ "Chờ duyệt"; ghi lần thử |
| E4 | 4 | Đã có thiết bị "Chờ duyệt" | "Bạn đang có thiết bị chờ duyệt" — cho thay thế bằng thiết bị mới | Thiết bị chờ cũ bị hủy |

**UC-003 — Chấm công vào**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Nhân viên |
| Preconditions | Thiết bị "Đang dùng" hoặc ngoại lệ thiết bị còn hạn; chưa chấm vào hôm nay; từ Phase 2: đã xác nhận nội quy |
| Postconditions | Thành công: bản ghi chấm vào (giờ server theo giờ Việt Nam, IP, thiết bị, nguồn); nếu đủ điều kiện: một lượt hộp điểm ở trạng thái "Treo". Thất bại: không có bản ghi |
| Truy vết | BO-01, BO-03, BO-04, BO-05 · FR-008, FR-010, FR-013, FR-014, FR-022 · BR-003 → BR-006, BR-009, BR-010, BR-016, BR-019, BR-020, BR-031 · AC-016 → AC-019, AC-023 → AC-026, AC-038 → AC-045, AC-076, AC-077 |

*Main Flow:*
1. Nhân viên mở app, bấm "Chấm vào".
2. Hệ thống kiểm IP văn phòng (BR-005) và cấp challenge dùng một lần (BR-004).
3. Từ Phase 2, lần vào đầu ngày: app mở camera trước, nhân viên chụp selfie (FR-022).
4. Nhân viên mở khóa vân tay/FaceID; điện thoại ký challenge (từ Phase 2 ký thêm bằng khóa thiết bị bổ sung).
5. Hệ thống xác minh chữ ký, ghi giờ vào.
6. Nếu chấm vào ≤ 09:00 trong ngày làm việc: hệ thống quay hộp điểm (BR-010), điểm ở trạng thái "Treo".
7. App hiển thị trong ≤ 3 giây: biên nhận "Chấm vào 08:21", lời chúc buổi sáng (FR-013), hiệu ứng mở hộp, 🔥 chuỗi hiện tại.
8. (Mở rộng) Bot Telegram gửi biên nhận (FR-031).

*Alternative Flow:*
- **A1 (bước 6):** Chấm vào sau 09:00 → không có hộp điểm; vẫn có lời chúc; ngày sẽ là "Đi muộn".
- **A2 (bước 4):** Người có ngoại lệ thiết bị → bỏ bước ký; bản ghi gắn nhãn "Ngoại lệ thiết bị".
- **A3 (bước 5):** Thứ 7, Chủ nhật, ngày lễ → ghi nhận, báo "Hôm nay không phải ngày làm việc", không hộp điểm (BR-009).
- **A4 (bước 3):** Nhân viên từ chối quyền camera → bản ghi vẫn được nhận, gắn cờ "Thiếu selfie", ngày đó không có hộp điểm [Giả định A-45].

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 2 | IP không thuộc văn phòng, hoặc thuộc danh sách chặn (VPN) | "Bạn chưa kết nối Wi-Fi Fado (đang dùng 4G hoặc VPN?)" | Không ghi |
| E2 | 2 | Thiết bị chưa duyệt / đã thu hồi | "Thiết bị đang chờ HR duyệt" / "Thiết bị đã bị thu hồi" | Không ghi |
| E3 | 5 | Chữ ký sai, challenge đã dùng hoặc hết hạn | "Xác thực thất bại, vui lòng thử lại" | Không ghi |
| E4 | 5 | Đã chấm vào hôm nay | "Bạn đã chấm vào lúc 08:21" | Không tạo bản ghi, không quay thêm |
| E5 | 5–7 | Mất mạng giữa chừng | "Chưa ghi nhận được — thử lại" (chỉ coi là xong khi thấy biên nhận) | Không ghi hoặc đã ghi đúng một lần (server chống trùng) |
| E6 | 8 | Telegram lỗi | Không hiện lỗi cho nhân viên | Chấm công vẫn thành công; ghi log |

**UC-004 — Chấm công ra**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Nhân viên |
| Preconditions | Đã chấm vào hôm nay; thiết bị hợp lệ |
| Postconditions | Thành công: giờ ra cập nhật; nếu đủ công: điểm treo được cộng, điểm dư công được ghi. Thất bại: giữ nguyên dữ liệu trước đó |
| Truy vết | BO-01, BO-05 · FR-009, FR-010, FR-013, FR-015 · BR-005 → BR-008, BR-011, BR-012 · AC-020 → AC-022, AC-046 → AC-053 |

*Main Flow:*
1. Nhân viên bấm "Chấm ra"; hệ thống kiểm IP, cấp challenge.
2. Nhân viên mở khóa vân tay/FaceID; hệ thống xác minh, ghi giờ ra.
3. Hệ thống tính phút làm thực (BR-007) và trạng thái ngày (BR-008).
4. Nếu đủ công: cộng điểm treo (BR-011) và điểm dư công (BR-012).
5. App hiển thị lời tạm biệt: giờ ra, giờ làm hôm nay, dư công, điểm vừa cộng.

*Alternative Flow:*
- **A1:** Chấm ra lần nữa trong ngày (quay lại làm tiếp) → giờ ra lấy lần cuối; điểm dư công và điểm treo được tính lại bằng giao dịch điều chỉnh [Giả định A-41].
- **A2:** Chấm ra sau 20:00 → ghi giờ thật, công chỉ tính đến 20:00, gắn cờ cho HR.
- **A3:** Thiếu công → điểm treo bị hủy; app báo "Hôm nay còn thiếu X phút — điểm treo đã bay mất".

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 1 | Chưa chấm vào hôm nay | "Bạn chưa chấm vào hôm nay — tạo đơn bù công" (từ Phase 2) | Không ghi |
| E2 | 1 | IP không thuộc văn phòng | Như UC-003 E1 | Không ghi |
| E3 | 2 | Chữ ký sai / challenge hết hạn | Như UC-003 E3 | Giờ ra cũ (nếu có) giữ nguyên |

**UC-005 — Tính công & thành tích ngày (Hệ thống)**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Hệ thống |
| Kích hoạt | Chấm ra; duyệt đơn; khai báo sự cố; sửa lịch; mở lịch công/ví |
| Preconditions | Có bản ghi chấm, đơn, lịch |
| Postconditions | Trạng thái ngày, chuỗi, hạng tạm tính cập nhật; giao dịch điểm còn thiếu được ghi đúng một lần |
| Truy vết | BO-01, BO-04 · FR-011, FR-016, FR-017 · BR-007, BR-008, BR-013 → BR-016, BR-031 · AC-027 → AC-035, AC-054 → AC-062, AC-139, AC-140 |

*Main Flow:*
1. Lấy bản ghi chấm, đơn đã duyệt, sự cố, lịch làm việc của người đó.
2. Tính phút làm thực (BR-007), phân loại ngày (BR-008).
3. Tính lại chuỗi từ ngày đầu dùng app (BR-013) và mốc thưởng (BR-014).
4. Ghi các giao dịch điểm còn thiếu, không ghi trùng; cắt phần vượt trần (BR-016).
5. Cập nhật hạng tạm tính (BR-015).

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 2 | Dữ liệu mâu thuẫn (giờ ra trước giờ vào) | Ngày ở trạng thái "Cần HR kiểm tra" | Không cộng điểm ngày đó |
| E2 | 4 | Vượt trần | Cắt phần vượt, lịch sử ghi "Chạm trần" | Ví chỉ tăng phần trong trần |

**UC-006 — Chốt tháng (Hệ thống)**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Hệ thống |
| Kích hoạt | Yêu cầu đầu tiên tới hệ thống sau khi hết tháng (lần đầu: 01/12/2026) |
| Postconditions | Tháng được đánh dấu "Đã chốt"; điểm hạng được cộng đúng một lần |
| Truy vết | BO-04 · FR-018 · BR-015 · AC-063 → AC-066, AC-141, AC-142 |

*Main Flow:* 1. Kiểm tháng trước đã chốt chưa (có khóa chống chạy song song). 2. Tính hạng từng người (BR-015). 3. Cộng điểm hạng. 4. Đánh dấu "Đã chốt". 5. (Mở rộng) Gửi chúc mừng Telegram.

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 1 | Hai yêu cầu cùng lúc | Chỉ một tiến trình chốt | Không cộng trùng |
| E2 | — | Đơn được duyệt sau khi đã chốt | Không chốt lại; HR điều chỉnh điểm tay nếu cần [Giả định A-51] | Hạng giữ nguyên |

**UC-007 — Xem ví điểm & thành tích**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Nhân viên |
| Postconditions | Không đổi dữ liệu |
| Truy vết | BO-05 · FR-019, FR-016, FR-017, FR-051 · BR-017, BR-032, BR-037 · AC-061, AC-062, AC-067, AC-068, AC-135 → AC-138 |

*Main Flow:* 1. Nhân viên mở "Thành tích". 2. Hệ thống hiện: số dư điểm và lịch sử từng giao dịch (nguồn, ngày); 🔥 chuỗi + lịch T2–T6 của 2 tuần gần nhất + mốc tiếp theo và điểm thưởng; hạng tháng tạm tính + "còn thiếu bao nhiêu ngày để lên hạng".

*Exception Flow:* E1 — gọi dữ liệu của người khác → từ chối (403), không trả dữ liệu.

**UC-008 — Quản trị lịch, IP, quy tắc điểm, lời chúc**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Admin |
| Postconditions | Cấu hình mới có hiệu lực theo quy tắc; nhật ký ghi lại |
| Truy vết | BO-01, BO-06 · FR-010, FR-012, FR-013, FR-020 · BR-005, BR-009, BR-016 · AC-026, AC-036, AC-037, AC-041, AC-069 → AC-072 |

*Main Flow:* 1. Admin mở "Cấu hình". 2. Sửa lịch (ngày lễ, nghỉ bù, làm bù), danh sách IP văn phòng / IP chặn, kho lời chúc. 3. Quy tắc điểm: trong hạn nạp qua seed/database; hệ thống kiểm giới hạn cứng trước khi lưu (BR-016); màn hình sửa trực tiếp ở FR-043 (sau hạn). 4. Hệ thống lưu, ghi nhật ký; ngày công bị ảnh hưởng được tính lại.

*Exception Flow:*
| Mã | Bước | Tình huống | Hệ thống phản hồi | Trạng thái dữ liệu sau lỗi |
|---|---|---|---|---|
| E1 | 3 | Vượt giới hạn cứng | Báo giới hạn bị vượt | Cấu hình cũ giữ nguyên |
| E2 | 2 | IP sai định dạng | Báo lỗi tại trường | Không lưu |

**UC-009 — Xem nhật ký thao tác**

| Thành phần | Nội dung |
|---|---|
| Actor | Chính: Admin |
| Truy vết | BO-03 · FR-004 · BR-017 · AC-007, AC-008 |

*Main Flow:* 1. Admin mở "Nhật ký", lọc theo người, loại thao tác, ngày. 2. Hệ thống hiện ai, lúc nào, thao tác, giá trị cũ → mới, lý do. Không có chức năng sửa/xóa.

**UC-010 → UC-018 — Đặc tả rút gọn (Phase 2–4)**

| UC | Preconditions | Main Flow | Ngoại lệ chính (phản hồi · dữ liệu) | Truy vết |
|---|---|---|---|---|
| UC-010 Đơn bù công | Ngày làm việc có thiếu vào/ra hoặc chấm lỗi | NV chọn ngày, giờ đề nghị, lý do → "Chờ duyệt" → quản lý trực tiếp duyệt/từ chối → ngày tính lại (ký hiệu BC) | Quá 3 ngày làm việc / giờ ngoài khung → chặn, không tạo · Người không phải quản lý trực tiếp duyệt → chặn | FR-025, FR-026 · BR-001, BR-022, BR-027 · AC-083 → AC-089 |
| ~~UC-011 HR chấm hộ~~ — **Bỏ 16/11/2026** | — | Không ai chấm thay người khác. Quên / hỏng / hết pin điện thoại → nhân viên tạo đơn bù công giờ vào / ra thật (UC-010), quản lý trực tiếp duyệt | — | ~~FR-027 · BR-023 · AC-090 → AC-093~~ → FR-025 · BR-022 · AC-130 |
| UC-012 Sự cố & báo lỗi | HR xác định có sự cố | HR khai báo khung giờ + phạm vi → chọn người bị ảnh hưởng → bù công hàng loạt (ký hiệu SC). NV bấm "Báo lỗi chấm công" → HR nhận | Thiếu khung giờ → không lưu | FR-028, FR-029 · BR-024 · AC-094 → AC-096 |
| UC-013 HR xem selfie | Ngày có selfie | HR mở chi tiết ngày → xem ảnh | NV khác xem ảnh → 403 · ảnh > 60 ngày → "Ảnh đã hết hạn lưu" | FR-023 · BR-020, BR-032 · AC-079, AC-080 |
| UC-014 Telegram | Người dùng tự kết nối | Bấm "Kết nối Telegram" → mở bot bằng link có mã một lần → bot nhận /start → liên kết; nhận biên nhận, chúc mừng, (HR) việc cần duyệt; /stop để hủy | Mã hết hạn → không liên kết · Telegram lỗi → không ảnh hưởng chấm công | FR-030, FR-031, FR-032, FR-038 · BR-028 · AC-097 → AC-104, AC-113 |
| UC-015 Đơn nghỉ phép | — | NV chọn ngày, cả ngày / nửa sáng / nửa chiều, loại phép, lý do → quản lý trực tiếp duyệt → ngày tính P / P½, chuỗi giữ | Trùng ngày với đơn khác → chặn | FR-033, FR-026 · BR-025, BR-027 · AC-105 → AC-107 |
| UC-016 Đơn công tác | — | NV chọn ngày, nơi đến, mục đích → quản lý trực tiếp duyệt → ngày CT đủ công, chuỗi giữ, không điểm | Trùng ngày → chặn | FR-034, FR-026 · BR-026 · AC-108 |
| UC-017 Lịch công & bảng công | — | NV xem lịch tháng của mình; HR xem bảng công tháng, lọc theo người, xuất Excel mẫu Phụ lục A.13 PROPOSAL | NV mở bảng công HR → 403 | FR-035, FR-036, FR-037 · BR-008, BR-032 · AC-109 → AC-112 |
| UC-018 Đổi quà Solace | Số dư đủ; món còn hàng | NV chọn món → phiếu QR 15 phút, điểm bị giữ → quầy quét/xác nhận → trừ điểm; HR/Admin xem báo cáo tháng | Không đủ điểm / quá 2 món/ngày → chặn · phiếu hết hạn → trả điểm · xác nhận 2 lần → "Phiếu đã dùng" | FR-039, FR-040, FR-041 · BR-029, BR-030 · AC-114 → AC-120 |

*User Story (tóm tắt Phase 1):* **US-001** — Là nhân viên, tôi muốn chấm công chỉ bằng một chạm vân tay khi tới văn phòng và được chào buổi sáng, mở hộp điểm, thấy chuỗi đúng giờ của mình, để việc đi làm đúng giờ thành niềm vui hằng ngày.

### 2.3 Functional Requirements

#### 2.3.1 Functional List

**Module A — Nền tảng & tài khoản**
| ID | Chức năng | Mô tả (ai làm, dữ liệu gì, kết quả gì) | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-001 | Đăng nhập Fado SSO | Mọi người đăng nhập bằng Fado SSO; lần đầu tạo hồ sơ vai trò Nhân viên | REQ-01 | UC-001 | BO-01 | P0 | 0 |
| FR-002 | Quản lý người dùng & vai trò | Admin gán vai trò HR, BOD, Admin, Quản lý Solace (mọi người là Nhân viên; một người nhiều vai trò, nhiều người cùng vai trò; lọc theo vai trò); quyền của từng vai trò cố định, kiểm phía server. "Miễn chấm công" do HR bật cho từng người ở hồ sơ nhân viên (sửa 18/11, BRD 1.7 — không còn đi theo vai trò BOD) | REQ-01, REQ-02, REQ-15 | UC-001 | BO-01 | P0 | 0 |
| FR-003 | Cài app lên màn hình chính | PWA: manifest, icon, mở thẳng màn hình Chấm công; không có chế độ offline cho chấm công | REQ-03 | UC-001 | BO-01 | P0 | 0 |
| FR-004 | Nhật ký thao tác | Ghi mọi lần duyệt, sửa công, sửa điểm, đổi cấu hình, đổi vai trò, lần thử bị chặn: ai, lúc nào, cũ → mới, lý do; chỉ ghi thêm, không sửa/xóa; Admin xem và lọc | REQ-17 | UC-009 | BO-03 | P0 | 0 |
| FR-005 | Đăng ký thiết bị bằng Passkey | Nhân viên tạo Passkey (vân tay/FaceID) trên điện thoại; thiết bị "Chờ duyệt" | REQ-04 | UC-002 | BO-03 | P0 | 1 |
| FR-006 | HR duyệt / từ chối / thu hồi thiết bị | HR duyệt sau khi đối chiếu trực tiếp; duyệt thiết bị mới thì thu hồi thiết bị cũ; mỗi người 1 thiết bị "Đang dùng" | REQ-04, REQ-02 | UC-002 | BO-03 | P0 | 1 |
| FR-007 | Ngoại lệ thiết bị | HR bật cho từng người có máy không chạy Passkey: chấm bằng phiên SSO + IP văn phòng, gắn nhãn, có hạn | REQ-04 | UC-002 | BO-01 | P0 | 1 |
| FR-021 | Khóa thiết bị bổ sung | Khi đăng ký, trình duyệt tạo khóa không xuất ra được, không đồng bộ; mỗi lần chấm ký bằng cả Passkey và khóa này | REQ-35 | UC-002 | BO-03 | P0 | 2 |
| FR-024 | Xác nhận nội quy & điều khoản dữ liệu | Trước khi đăng ký thiết bị / chấm công, nhân viên đọc nội quy chấm công và điều khoản dữ liệu (ảnh selfie, Telegram), bấm đồng ý; ghi thời điểm | REQ-36, REQ-08 | UC-002 | BO-03 | P0 | 2 |

**Module B — Chấm công**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-008 | Chấm vào | Nhân viên bấm Chấm vào, mở khóa vân tay/FaceID, máy ký challenge; hệ thống ghi giờ vào | REQ-05 | UC-003 | BO-01, BO-03 | P0 | 1 |
| FR-009 | Chấm ra | Như FR-008 cho giờ ra; mỗi ngày một lần ra (từ 14/11); ra trước giờ về app hỏi lại (sửa 18/11) | REQ-05 | UC-004 | BO-01 | P0 | 1 |
| FR-010 | Kiểm IP văn phòng | Chỉ nhận lần chấm từ IP văn phòng (IPv4/IPv6) và không thuộc danh sách chặn; Admin quản lý hai danh sách | REQ-06, REQ-37 | UC-003, UC-004, UC-008 | BO-03 | P0 | 1 |
| FR-011 | Tính công ngày & phân loại | **Sửa 18/11 (BRD 1.7 — quy tắc chấm công v3, hiệu lực từ 19/11/2026; ngày trước đó giữ cách tính cũ):** công theo buổi — buổi sáng / buổi chiều mỗi buổi 0,5 công, đi muộn / về sớm chỉ đánh dấu số phút (BR-007, BR-008); ngày nghỉ có đơn làm ngày nghỉ được tính (BR-038). Trước 19/11: Phút làm thực trong khung 07:30–20:00 trừ 12:00–13:00; trạng thái Đúng giờ / Đi muộn / Thiếu công / Nửa ngày / Thiếu chấm ra / Vắng / Nghỉ phép / Công tác / Lễ; tính lại khi dữ liệu đổi | REQ-10 | UC-005 | BO-01 | P0 | 1 |
| FR-012 | Lịch làm việc & ngày lễ | Admin khai báo ngày lễ, nghỉ bù, làm bù theo năm; seed ngày lễ 2026–2027 | REQ-11 | UC-008 | BO-01 | P0 | 1 |
| FR-022 | Selfie khi chấm vào đầu ngày | Mở camera trước, chụp, nén ~200 KB, lưu storage nội bộ | REQ-08 | UC-003 | BO-03 | P0 | 2 |
| FR-023 | HR xem selfie; tự xóa sau 60 ngày | Chỉ HR xem ảnh trong chi tiết ngày; ảnh quá 60 ngày tự xóa | REQ-08 | UC-013 | BO-03 | P0 | 2 |

**Module C — Đơn từ & bảng công**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-025 | Đơn bù công | Nhân viên tạo đơn (ngày, giờ vào/ra đề nghị, lý do) | REQ-13 | UC-010 | BO-01 | P0 | 2 |
| FR-026 | Duyệt đơn | Quản lý trực tiếp của người tạo đơn duyệt / từ chối (lý do bắt buộc) đơn bù công, nghỉ phép, công tác (HR không duyệt — 16/11/2026, BR-034); người tạo hủy được khi đang chờ; duyệt xong tính lại công và chuỗi | REQ-13, REQ-12, REQ-14, REQ-02 | UC-010, UC-015, UC-016 | BO-02 | P0 | 2 |
| FR-027 | ~~HR chấm hộ~~ — **Bỏ 16/11/2026** | Không còn chức năng chấm hộ; không chấm được thì tạo đơn bù công (FR-025) | ~~REQ-28~~ | ~~UC-011~~ | — | — | — |
| FR-028 | Khai báo sự cố & bù công hàng loạt | HR khai báo khung giờ, phạm vi sự cố; bù công hàng loạt cho người bị ảnh hưởng | REQ-39 | UC-012 | BO-01 | P0 | 2 |
| FR-029 | Báo lỗi chấm công | Nhân viên gửi báo lỗi (mô tả, giờ, thiết bị, lỗi cuối cùng) cho HR | REQ-39 | UC-012 | BO-01 | P0 | 2 |
| FR-033 | Đơn nghỉ phép | Cả ngày / nửa sáng / nửa chiều, loại phép, lý do; trong hạn chưa tính số dư | REQ-12 | UC-015 | BO-02 | P0 | 3 |
| FR-034 | Đơn công tác | Ngày, nơi đến, mục đích | REQ-14 | UC-016 | BO-02 | P0 | 3 |
| FR-035 | Lịch công cá nhân | Nhân viên xem lịch theo **kỳ công 28 → 27** (BR-036): ký hiệu, giờ vào/ra mỗi ngày | REQ-15 | UC-017 | BO-02 | P0 | 3 |
| FR-036 | Bảng công (HR, BOD) | Bảng công theo **kỳ công 28 → 27** (BR-036), lọc theo người, công ty, phòng ban; BOD chỉ xem, không mở chi tiết ngày (selfie) | REQ-15 | UC-017 | BO-02 | P0 | 3 |
| FR-037 | Xuất Excel bảng công | 2 sheet theo mẫu Phụ lục A.13 PROPOSAL, theo kỳ 28 → 27, thêm cột Công ty, Phòng ban, Vị trí | REQ-15 | UC-017 | BO-02 | P0 | 3 |

**Module E — Hào hứng (gamification)**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-013 | Lời chúc sáng / tạm biệt | Câu chúc xoay vòng từ kho câu (Admin quản lý), có tên, chuỗi, điểm, giờ làm | REQ-18 | UC-003, UC-004, UC-008 | BO-05 | P0 | 1 |
| FR-014 | Hộp điểm ngẫu nhiên + điểm treo | Server quay theo bảng xác suất khi chấm vào đúng giờ; điểm treo tới khi đủ công | REQ-19 | UC-003 | BO-04, BO-05 | P0 | 1 |
| FR-015 | Điểm dư công | Tính khi chấm ra theo bậc thang, có trần ngày/tháng | REQ-20 | UC-004 | BO-05 | P0 | 1 |
| FR-016 | Chuỗi đúng giờ + mốc thưởng | Đếm ngày đúng giờ liên tiếp, lịch 2 tuần; **từ ngày thứ 3 là bắt đầu chuỗi, mỗi ngày được cộng điểm**, thêm thưởng mốc 5/10/15/20 và chu kỳ 20 ngày; 🔥 + số chuỗi sau tên ở trang Tôi (sửa 17/11, BRD 1.6) | REQ-21 | UC-005, UC-007 | BO-04 | P0 | 1 |
| FR-017 | Hạng chuyên cần tạm tính | Hiển thị hạng 💎/🥇/🥈 tạm tính, **% đúng giờ** của tháng và số ngày còn thiếu để lên hạng / còn được lỡ để giữ hạng | REQ-22 | UC-005, UC-007 | BO-04 | P0 | 1 |
| FR-018 | Chốt tháng & cộng điểm hạng | Chốt một lần sau khi hết tháng, cộng điểm hạng | REQ-22 | UC-006 | BO-04 | P0 | 1 |
| FR-019 | Ví điểm | Số dư, lịch sử giao dịch (nguồn, ngày); sổ cái chỉ ghi thêm | REQ-23 | UC-007 | BO-05, BO-06 | P0 | 1 |
| FR-051 | Vinh danh tháng (không xếp hạng) | Trang vinh danh: mọi người đạt 💎 Kim cương của tháng đã chốt gần nhất và của tháng này (tạm tính), xếp theo tên (ABC), không thứ hạng, không số liệu từng người; số liệu tập thể; mỗi người tự ẩn tên mình (BR-037). Đáp ứng đề thi "không so sánh hơn thua, hàng tháng tự vinh danh người chuyên cần nhất" | REQ-22, REQ-34 (phần trong app) | UC-007 | BO-05 | P0 | 1 |
| FR-052 | Đơn làm ngày nghỉ (Chủ nhật / lễ / nghỉ bù) | Thêm 18/11 (BRD 1.7): nhân viên tạo đơn cho một ngày nghỉ (trước tối đa 90 ngày hoặc báo sau tối đa 30 ngày), chọn **Tính công** (làm theo ca / đổi ngày nghỉ: công theo buổi như ngày thường — ký hiệu LC) hoặc **Tăng ca** (giờ làm thực ghi vào cột tăng ca ngày nghỉ để HR tính lương — TC, không cộng công; ngày lễ vẫn L = 1). Quản lý trực tiếp duyệt như mọi đơn; vẫn chấm vào / ra ở Wi-Fi văn phòng + selfie (BR-038) | PO 18/11/2026 | UC-010 | BO-02 | P0 | 3 |
| FR-053 | Gỡ lần chấm nhầm | Thêm 18/11 (BRD 1.7): HR / Admin gỡ một lần chấm nhầm (bắt buộc lý do, ghi nhật ký; gỡ lần vào thì gỡ luôn lần ra của ngày đó) để nhân viên chấm lại; không xoá dữ liệu, không thu hồi điểm đã cộng, không gỡ ngày thuộc kỳ đã chốt (BR-006, BR-036) | PO 18/11/2026 | UC-013 | BO-03 | P0 | 3 |
| FR-054 | Đăng nhập email + mật khẩu (Phase demo) & access token 12 giờ | Thêm 18/11 (BRD 1.8, ADR-018): form email công ty + mật khẩu do HR / Admin cấp; đăng nhập xong nhận **access token sống 12 giờ, không có refresh token** (hết hạn đăng nhập lại) — trình duyệt / PWA giữ ở cookie httpOnly, ứng dụng khác lấy qua API và gửi `Authorization: Bearer`. Sai 5 lần → khoá tạm 15 phút (BR-039). Nút Fado SSO vẫn hiện; bản demo bấm vào báo "Fado SSO mở ở bản chính thức". Khi dùng chính thức: tắt form mật khẩu, chỉ Fado SSO (tài khoản cùng email được gắn SSO ở lần đầu, giữ dữ liệu) | REQ-40 | UC-001 | BO-02 | P0 | 5+ |
| FR-055 | Tài khoản người dùng | Thêm 18/11 (BRD 1.8): HR và Admin **tạo tài khoản** (email, họ tên, mã NV, mật khẩu tạm); Admin **khoá / mở** tài khoản, **đặt lại mật khẩu** (mọi phiên cũ của người đó hết hiệu lực); nhân viên tự **đổi mật khẩu**. Onboarding tự phục vụ: Phase sau | REQ-40, REQ-41 | UC-001, UC-023 | BO-02 | P0 | 5+ |
| FR-056 | Vai trò & quyền (RBAC) | Thêm 18/11 (BRD 1.8, ADR-019): người dùng → vai trò → quyền lưu trong hệ thống. Admin xem quyền của từng vai trò, bật / tắt quyền, tạo vai trò mới (mã, tên, mô tả), xoá vai trò tự tạo không còn ai giữ. Vai trò hệ thống không đổi mã, không xoá; vai trò Admin luôn giữ quyền "Vai trò & quyền", "Gán vai trò". Đổi quyền có hiệu lực ngay ở lần thao tác kế tiếp | REQ-41, REQ-44 | UC-001 | BO-02 | P0 | 5+ |
| FR-057 | Tổ chức nhiều công ty & phân công | Thêm 18/11 (BRD 1.8, ADR-020): công ty có công ty mẹ (Fado Group → Micafi, Woka, Proship); phòng ban có bộ phận con cùng công ty; nơi làm việc. Một nhân viên nhiều **phân công** (công ty, phòng ban / bộ phận, vị trí, quản lý trực tiếp, loại hình lao động, ngày vào làm, nơi làm việc), đúng một phân công chính (dùng cho hiển thị, bảng công, vinh danh). Nhân viên xem thẻ "Công việc & tổ chức" cho từng phân công | REQ-42 | UC-023 | BO-02 | P0 | 5+ |
| FR-020 | Quy tắc điểm có giới hạn cứng | **Sửa 18/11 (BRD 1.8):** HR (không còn Admin) cấu hình hộp quà ngẫu nhiên trên màn hình SCR-029 — thấp nhất +5 hoặc +10, cao nhất 50 → 100 là "trúng số" tỉ lệ hiếm (≤ 1%); lưu thành phiên bản mới, hiệu lực từ ngày mai (BR-016). Quy tắc lưu trong database (seed trong hạn), có ngày hiệu lực; kiểm giới hạn cứng khi lưu; trần tổng 1.500/người/tháng | REQ-24 | UC-008 | BO-06 | P0 | 1 |

**Module G — Thông báo Telegram (mở rộng)**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-030 | Kết nối Telegram | Liên kết bằng link có mã một lần (10 phút); hủy bằng /stop hoặc trong app | REQ-29 | UC-014 | BO-05 | P1 | 2+ |
| FR-031 | Biên nhận + lời chúc qua Telegram | Gửi sau mỗi lần chấm; nút "Không phải tôi" báo HR và gắn cờ lần chấm | REQ-30 | UC-014 | BO-03, BO-05 | P1 | 2+ |
| FR-032 | Chúc mừng thành tích | Mốc chuỗi, Jackpot, lên hạng, điểm hạng | REQ-31 | UC-014 | BO-05 | P1 | 2+ |
| FR-038 | Báo việc cho HR / quầy | Thiết bị, đơn chờ duyệt; phiếu đổi quà mới; nút mở đúng màn hình trong app, không duyệt trong chat | REQ-33 | UC-014 | BO-02 | P1 | 3+ |

**Module F — Đổi quà Solace (mở rộng)**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-039 | Danh mục quà | Món, giá bán, giá điểm tự tính, Còn / Tạm hết; **Quản lý Solace** quản lý món và Còn / Tạm hết (16/11/2026) | REQ-25 | UC-018 | BO-06 | P1 | 4 |
| FR-040 | Đổi quà bằng phiếu QR | Phiếu 15 phút giữ điểm; quầy xác nhận mới trừ; hết hạn trả điểm | REQ-26 | UC-018 | BO-05 | P1 | 4 |
| FR-041 | Báo cáo chi phí & ngân sách | Điểm phát theo nguồn, điểm đã đổi, quy ra tiền, món đổi nhiều; cảnh báo 80% ngân sách | REQ-27 | UC-018 | BO-06 | P1 | 4 |

**Sau hạn (chỉ ở mức danh sách)**
| ID | Chức năng | Mô tả | REQ | UC | BO | Ưu tiên | Phase |
|---|---|---|---|---|---|---|---|
| FR-042 | Phát hiện bất thường | Nhiều tài khoản một máy, chấm sát nhau cùng máy, giờ quá đều, selfie trùng, chấm sau 20:00, Passkey đồng bộ dùng ở máy lạ → hàng chờ HR, treo điểm ngày bị cờ | REQ-16 | UC-019 | BO-03 | P2 | Sau hạn |
| FR-043 | Màn hình cấu hình điểm | Admin sửa quy tắc điểm trên màn hình trong giới hạn cứng | REQ-24 | UC-020 | BO-06 | P2 | Sau hạn |
| FR-044 | Kiosk QR động | Tablet/TV hiển thị QR đổi mỗi 30 giây; QR hợp lệ khi kèm IP văn phòng | REQ-07 | UC-021 | BO-03 | P2 | Sau hạn |
| FR-045 | GPS phụ | Ghi vị trí lúc chấm nếu được phép; không chặn | REQ-09 | UC-021 | BO-03 | P2 | Sau hạn |
| FR-046 | Nhắc nhở qua Telegram | Quên chấm ra (19:30), chuỗi sắp đạt mốc, điểm sắp hết hạn | REQ-32 | UC-022 | BO-01 | P2 | Sau hạn |
| FR-047 | Vinh danh trên nhóm Telegram | Chỉ tin tích cực, chỉ người tự chọn tham gia | REQ-34 | UC-022 | BO-05 | P2 | Sau hạn |
| FR-048 | Onboarding nhân viên & manager | HR bật / tắt **Miễn chấm công** cho từng người (sửa 18/11, ADR-016 sửa — không chấm, không điểm, không vào bảng công / hạng / vinh danh; vẫn dùng chức năng theo vai trò). Người đăng nhập lần đầu ở trạng thái "Chờ onboarding"; HR (quyền onboarding) chọn công ty, phòng ban (trưởng phòng gợi ý làm manager), vị trí, manager, mã NV rồi "Hoàn tất onboarding" — xong mới đăng ký thiết bị (BR-035); danh mục công ty, phòng ban, vị trí; manager duyệt đơn của nhân viên mình (BR-034). Phòng ban con, manager xem công nhóm: sau hạn | REQ-38 | UC-023 | BO-02 | P0 | Trong hạn (16/11/2026) |
| FR-049 | Số dư phép năm | Số ngày phép năm, đã nghỉ, còn lại; chặn vượt (cần Q-06) | REQ-12 | UC-024 | BO-02 | P2 | Sau hạn |
| FR-050 | Hạn dùng điểm | Điểm hết hạn 6 tháng (dùng cũ trước), nhắc trước 14 ngày | REQ-23 | UC-024 | BO-06 | P2 | Sau hạn |

> Ghi chú: Module D (chống gian lận) gồm FR-004, FR-021, FR-024, FR-042 đã xếp vào bảng theo nơi chúng chạy; REQ-37 (cấu hình mạng IT) là ràng buộc hạ tầng, đặc tả ở NFR-002 và C-05.

#### 2.3.2 Workflow — Trạng thái & chuyển trạng thái
| Đối tượng | Từ | Sang | Ai / sự kiện | Điều kiện (BR) | FR |
|---|---|---|---|---|---|
| Thiết bị | — | Chờ duyệt | Nhân viên đăng ký | Passkey tạo thành công | FR-005 |
| Thiết bị | Chờ duyệt | Đang dùng | HR duyệt | BR-001, BR-002 | FR-006 |
| Thiết bị | Chờ duyệt | Từ chối | HR từ chối | Lý do bắt buộc | FR-006 |
| Thiết bị | Đang dùng | Đã thu hồi | HR thu hồi / duyệt thiết bị mới | BR-002 | FR-006 |
| Ngày công | Chưa có dữ liệu | Đang làm | Chấm vào | BR-005 | FR-008 |
| Ngày công | Đang làm | Đã tính | Chấm ra | BR-007, BR-008 | FR-009, FR-011 |
| Ngày công | Đang làm | Thiếu chấm ra | 23:59 không có giờ ra | BR-008 | FR-011 |
| Ngày công | Thiếu chấm ra / Vắng | Đã tính (BC / SC / P / CT) | Đơn được duyệt, sự cố | BR-022 → BR-026 | FR-026 → FR-028 |
| Điểm treo | — | Treo | Mở hộp khi chấm vào đúng giờ | BR-010 | FR-014 |
| Điểm treo | Treo | Đã cộng / Đã hủy | Chấm ra đủ công / thiếu công | BR-011 | FR-014 |
| Đơn (bù công, nghỉ phép, công tác) | — | Chờ duyệt | Nhân viên gửi | BR-022, BR-025, BR-026 | FR-025, FR-033, FR-034 |
| Đơn | Chờ duyệt | Đã duyệt / Từ chối / Đã hủy | Quản lý trực tiếp / người tạo | BR-001, BR-027, BR-034 | FR-026 |
| Tháng | Đang mở | Đã chốt | Yêu cầu đầu tiên sau khi hết tháng | BR-015 | FR-018 |
| Phiếu đổi quà | — | Đang giữ | Nhân viên tạo | BR-029 | FR-040 |
| Phiếu đổi quà | Đang giữ | Đã giao / Hết hạn | Quầy xác nhận / quá 15 phút | BR-029 | FR-040 |

#### 2.3.3 Input / Output
| Dữ liệu | Trường chính | Bắt buộc | Ràng buộc | FR |
|---|---|---|---|---|
| Lần chấm | Loại (vào/ra), thời gian server, IP, thiết bị, nguồn (Passkey / ngoại lệ / bù công / sự cố), chữ ký, selfie (từ Phase 2) | Có (selfie: lần vào đầu ngày) | BR-003 → BR-006, BR-019, BR-020 | FR-008, FR-009, FR-022 |
| Thiết bị | Người dùng, passkey (credential), khóa thiết bị bổ sung, trạng thái, người duyệt | Có | BR-002 | FR-005, FR-006, FR-021 |
| Đơn bù công | Ngày, giờ vào/ra đề nghị, lý do | Có | BR-022 | FR-025 |
| Đơn nghỉ phép | Ngày, cả ngày / nửa sáng / nửa chiều, loại phép, lý do | Có | BR-025 | FR-033 |
| Đơn công tác | Ngày bắt đầu – kết thúc, nơi đến, mục đích | Có | BR-026 | FR-034 |
| Sự cố | Từ – đến (giờ), phạm vi (toàn công ty / danh sách), mô tả | Có | BR-024 | FR-028 |
| Quy tắc điểm | Bảng xác suất hộp, bậc dư công, mốc chuỗi, hạng, trần, hệ số, ngân sách, ngày hiệu lực | Có | BR-016 | FR-020 |
| Giao dịch điểm | Người, số điểm (+/−), nguồn, ngày công liên quan, lý do (nếu điều chỉnh) | Có | BR-017 | FR-019 |
| Phiếu đổi quà | Người, món, giá điểm, mã QR, hạn | Có | BR-029 | FR-040 |

**Đầu ra:** màn hình Chấm công (biên nhận, lời chúc, hộp điểm, chuỗi) — FR-008, FR-013, FR-014; Thành tích & ví — FR-016, FR-017, FR-019; lịch công cá nhân — FR-035; bảng công tháng — FR-036; file Excel 2 sheet — FR-037; báo cáo chi phí quà — FR-041; tin Telegram — FR-031, FR-032, FR-038.

#### 2.3.4 System Behavior — Phản hồi & thông báo
| FR | Sự kiện | Hệ thống phản hồi | Thông báo (người nhận, kênh, nội dung chính) |
|---|---|---|---|
| FR-008 | Chấm vào thành công | Biên nhận + lời chúc + hộp điểm ≤ 3 giây | Nhân viên — Telegram (nếu kết nối): "☀️ Chào buổi sáng … ✅ Chấm vào 08:21 · 🎁 +6 (treo) · 🔥 8 ngày" |
| FR-009 | Chấm ra thành công | Lời tạm biệt, giờ làm, dư công, điểm cộng | Nhân viên — Telegram: "👋 Hẹn mai gặp lại! Ra 17:45 · 8h15 · ⏱ +2" |
| FR-016 | Đạt mốc chuỗi | Hiệu ứng chúc mừng, +điểm | Nhân viên — Telegram: "🔥 10 ngày đúng giờ! +110 điểm" |
| FR-005 | Thiết bị chờ duyệt | "Đã gửi HR duyệt" | HR — trong app; Telegram (FR-038) |
| FR-025, FR-033, FR-034 | Đơn mới | "Đã gửi" | Quản lý trực tiếp — trong app (số đếm menu); Telegram (FR-038) kèm nút mở đơn |
| FR-026 | Đơn được duyệt / từ chối | Trạng thái đơn đổi | Người tạo — trong app; Telegram |
| FR-031 | Bấm "Không phải tôi" | Lần chấm gắn cờ | HR — trong app; Telegram |
| FR-029 | Báo lỗi chấm công | "Đã gửi HR" | HR — trong app; Telegram |
| FR-040 | Phiếu đổi quà mới | Hiện mã QR + đếm ngược 15 phút | Quầy Solace — màn hình quầy; Telegram (FR-038) |
| FR-041 | Chi phí đạt 80% ngân sách | Cảnh báo trên báo cáo | Admin, HR — trong app; Telegram |

#### 2.3.5 Authorization — Phân quyền
| Chức năng / hành động | Nhân viên | HR | Admin | Nhân viên Solace |

> Cột BOD: BOD có quyền của Nhân viên (trừ chấm công) cộng **xem bảng công, báo cáo chi phí quà**. Manager không phải cột — xem dòng FR-026.
|---|---|---|---|---|
| FR-048, FR-057 Onboarding, phân công (công ty, phòng ban / bộ phận, vị trí, quản lý trực tiếp), miễn chấm công; danh mục tổ chức | ❌ | ✅ (trừ dòng của mình) | ❌ | ❌ |
| FR-008, FR-009 Chấm vào/ra | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) |
| FR-005 Đăng ký thiết bị | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) |
| FR-006 Duyệt / thu hồi thiết bị | ❌ | ✅ (trừ của mình) | ❌ | ❌ |
| FR-007 Ngoại lệ thiết bị | ❌ | ✅ (trừ của mình) | ❌ | ❌ |
| FR-025, FR-033, FR-034 Tạo đơn | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) | ✅ (của mình) |
| FR-026 Duyệt đơn | Chỉ **quản lý trực tiếp** của người tạo đơn (bất kể vai trò, trừ đơn của mình — BR-034) | ❌ (trừ khi là quản lý trực tiếp) | ❌ (trừ khi là quản lý trực tiếp) | ❌ (trừ khi là quản lý trực tiếp) |
| ~~FR-027 Chấm hộ~~ (bỏ 16/11/2026) | ❌ | ❌ | ❌ | ❌ |
| FR-028 Khai báo sự cố | ❌ | ✅ | ❌ | ❌ |
| FR-023 Xem selfie | ❌ | ✅ | ❌ | ❌ |
| FR-035 Lịch công cá nhân | ✅ (của mình) | ✅ | ❌ (trừ của mình) | ✅ (của mình) |
| FR-036, FR-037 Bảng công, Excel (kỳ 28 → 27) | ❌ (BOD: ✅ chỉ xem) | ✅ | ❌ (bỏ 18/11) | ❌ |
| FR-019 Ví điểm | ✅ (của mình) | ✅ (xem mọi người) | ❌ (trừ của mình) | ✅ (của mình) |
| FR-002 Vai trò | ❌ | ❌ | ✅ (trừ vai trò của mình) | ❌ |
| FR-054 Đăng nhập email + mật khẩu, đổi mật khẩu của mình | ✅ | ✅ | ✅ | ✅ |
| FR-055 Tạo tài khoản | ❌ | ✅ | ✅ | ❌ |
| FR-055 Khoá / mở, đặt lại mật khẩu | ❌ | ❌ | ✅ (trừ của mình) | ❌ |
| FR-056 Vai trò & quyền | ❌ | ❌ | ✅ | ❌ |
| FR-010 Wi-Fi / IP văn phòng | ❌ | ❌ | ✅ | ❌ |
| FR-012, FR-013, FR-024 Lịch nghỉ lễ, lời chúc, nội quy (chuyển HR 18/11) | ❌ | ✅ | ❌ | ❌ |
| FR-020 Cấu hình điểm (hộp quà ngẫu nhiên), FR-041 ngân sách quà (chuyển HR 18/11) | ❌ | ✅ | ❌ | ❌ |
| FR-004 Nhật ký | ❌ | ❌ | ✅ (chỉ xem) | ❌ |
| FR-039 Danh mục quà | ❌ | ❌ | ❌ | ✅ |
| FR-040 Xác nhận phiếu đổi quà | ❌ | ❌ | ❌ | ✅ |
| FR-041 Báo cáo chi phí | ❌ (BOD: ✅) | ✅ | ❌ (bỏ 18/11) | ❌ (bỏ 18/11) |
| Điều chỉnh điểm tay | ❌ | ✅ (trừ của mình, lý do bắt buộc) | ❌ | ❌ |

Mọi quyền được kiểm **phía server**, không chỉ ẩn nút (BR-032). Người giữ cả vai trò HR và Admin vẫn bị BR-001 chặn khi thao tác cho chính mình.

> Bảng trên là **bộ quyền mặc định** của vai trò hệ thống (18/11/2026). Từ BRD 1.8 quyền của vai trò lưu trong hệ thống — Admin chỉnh ở SCR-030 (FR-056); vai trò tự tạo dùng cùng danh mục quyền.

#### 2.3.6 Data Handling — Tạo, đọc, sửa, xoá
| Dữ liệu | Tạo | Đọc | Sửa (ai, ở trạng thái nào) | Xoá (mềm / cứng, ai) | Lưu lịch sử |
|---|---|---|---|---|---|
| Lần chấm | Nhân viên (tự chấm), hệ thống (bù công HR duyệt, sự cố) | Người đó, HR | Không sửa; sửa qua đơn bù công | Không xóa | Có |
| Thiết bị | Nhân viên | Người đó, HR | HR: duyệt/từ chối/thu hồi | Không xóa (thu hồi) | Có |
| Đơn | Nhân viên | Người đó, quản lý trực tiếp, HR (qua bảng công) | Người tạo: hủy khi "Chờ duyệt"; quản lý trực tiếp: duyệt/từ chối | Không xóa (hủy) | Có |
| Selfie | Nhân viên | HR | Không sửa | **Cứng, tự động sau 60 ngày** | Ghi sự kiện xóa |
| Giao dịch điểm | Hệ thống; HR (điều chỉnh) | Người đó, HR | Không sửa; điều chỉnh bằng giao dịch mới | Không xóa | Có (sổ cái) |
| Quy tắc điểm | Admin | Admin | Phiên bản mới, hiệu lực từ ngày sau | Không xóa (giữ phiên bản cũ) | Có |
| Liên kết Telegram | Nhân viên | Người đó | — | Nhân viên hủy (/stop) → xóa liên kết | Có |
| Nhật ký | Hệ thống | Admin | Không | Không | — |

## PHẦN 3. BUSINESS RULES
| ID | Rule Name | Description | Condition | Expected Behavior | Exception | Ví dụ | Áp dụng cho |
|---|---|---|---|---|---|---|---|
| BR-001 | Không tự duyệt | Không ai duyệt, điều chỉnh công/điểm, đổi vai trò cho chính mình | Người thao tác = người được thao tác | Chặn ở server, báo "Không được tự duyệt cho chính mình", ghi lần thử vào nhật ký | Người duyệt thay khi Admin kiêm HR duy nhất: [Chưa xác nhận — Q-22] | Thuận (HR) duyệt thiết bị của Thuận → chặn; HR tự chọn quản lý / tự đánh dấu không chấm công cho mình → chặn | FR-002, FR-006, FR-007, FR-026, FR-048 |
| BR-002 | Một thiết bị đang dùng | Mỗi người tối đa 1 thiết bị "Đang dùng" | HR duyệt thiết bị mới | Thiết bị cũ chuyển "Đã thu hồi" | Không có | Có máy A đang dùng, duyệt máy B → A thu hồi | FR-006 |
| BR-003 | Thiết bị đã duyệt mới chấm được | Lần chấm phải đến từ thiết bị "Đang dùng" của chính người đó | Khi chấm | Thiết bị khác trạng thái → từ chối | Ngoại lệ thiết bị (BR-018) | Máy "Chờ duyệt" bấm chấm → từ chối | FR-008, FR-009 |
| BR-004 | Challenge dùng một lần | Mỗi challenge chỉ ký được một lần, hết hạn sau 60 giây [Giả định A-40] | Khi xác minh chữ ký | Đã dùng / hết hạn → từ chối | Không có | Gửi lại chữ ký cũ → từ chối | FR-008, FR-009 |
| BR-005 | IP văn phòng | IP lấy từ header do proxy của Coolify gắn (không tin header từ trình duyệt) phải thuộc danh sách IP văn phòng (IPv4/IPv6) và không thuộc danh sách chặn | Mỗi lần chấm | Không đạt → từ chối, báo dùng Wi-Fi Fado | Bù công, sự cố không cần IP | IP 4G → từ chối; IP VPN công ty trong danh sách chặn → từ chối | FR-008, FR-009, FR-010 |
| BR-006 | Một lần vào, một lần ra mỗi ngày | **Sửa 18/11 (BRD 1.7):** mỗi ngày đúng 1 lần vào và 1 lần ra; bấm lần nữa bị chặn — chấm nhầm thì tạo đơn bù công (BR-022) hoặc nhờ HR / Admin gỡ lần chấm nhầm (FR-053). Bản cũ: Mỗi ngày tối đa 1 bản ghi chấm vào; chấm ra nhiều lần thì giờ ra là lần cuối [Giả định A-41] | Khi chấm | Vào lần 2 → báo đã chấm, không ghi, không quay; ra lần 2 → cập nhật giờ ra, tính lại điểm | Không có | Vào 08:21, bấm lại 08:25 → "Đã chấm lúc 08:21" | FR-008, FR-009 |
| BR-007 | Khung tính công | **Sửa 18/11 (BRD 1.7 — quy tắc chấm công v3, hiệu lực từ 19/11/2026; ngày trước đó giữ cách tính cũ):** khung chấm **05:00–24:00** (HR đổi được ở SCR-023), ngoài khung báo "Ngoài thời gian làm việc"; vẫn bắt buộc Wi-Fi văn phòng + selfie. Phút làm thực = min(ra, đóng chấm) − max(vào, **giờ vào theo quy định 08:30**) − phần trùng 12:00–13:00 (đến sớm vẫn Đúng giờ nhưng không cộng phút). Ví dụ v3: 07:30–17:30 = 480; 08:30–20:30 = 660. Trước 19/11: Phút làm thực = min(ra, 20:00) − max(vào, 07:30) − phần trùng 12:00–13:00; ghi giờ thật nhưng chỉ tính trong khung; ra sau 20:00 gắn cờ | Mỗi ngày làm việc | Tính theo công thức | Không có | Vào 07:10, ra 16:30 → 07:30–16:30 − 60 = 480; vào 08:30, ra 20:30 → 08:30–20:00 − 60 = 630, cờ "ra sau 20:00" | FR-011 |
| BR-008 | Phân loại ngày | **Sửa 18/11 (BRD 1.7 — quy tắc chấm công v3, hiệu lực từ 19/11/2026; ngày trước đó giữ cách tính cũ):** **công theo buổi** — buổi sáng 08:30–12:00, buổi chiều 13:00–17:30, mỗi buổi 0,5 công. Có mặt buổi sáng = vào trước 12:00 và ra sau 08:30; có mặt buổi chiều = vào trước 17:30 và ra sau 13:00. **Đi muộn** = vào sau giờ bắt đầu của buổi đầu tiên có mặt; **về sớm** = ra trước giờ kết thúc của buổi cuối cùng có mặt — chỉ đánh dấu và ghi số phút trên bảng công, **không trừ công**; bỏ hạn vào muộn 10:15. Đúng giờ (X, cộng chuỗi) = có mặt cả hai buổi, không muộn, không sớm, tự chấm. M = đủ hai buổi nhưng muộn / sớm. ½ = có mặt một buổi. V = không có mặt buổi nào, vắng, quên chấm ra. Nghỉ phép / WFH nửa ngày: buổi còn lại có mặt → +0,5. Ví dụ: 12:30–17:30 → ½ (chiều đúng giờ); 08:30–12:30 → ½; 07:30–16:30 → M, về sớm 60 phút; 10:16–17:30 → M, đi muộn 106 phút. Trước 19/11: Đúng giờ: vào ≤ 09:00 và ≥ 480 phút và vào/ra hợp lệ (không qua bù công). Đi muộn: vào sau 09:00 (đủ 480 vẫn đủ công). Thiếu công: < 480. Nửa ngày: 240–479 phút = 0,5 công. Dưới 240 = 0 công [Giả định A-37]. Thiếu chấm ra: có vào, không ra tới 23:59. Vắng: không chấm, không đơn | Khi tính công | Gán trạng thái và số công | Nghỉ phép, công tác, lễ theo đơn/lịch | 08:00–17:00 = 480 Đúng giờ; 09:05–18:10 = 485 Đi muộn, 1 công; 08:30–13:30 = 240 → 0,5 công; 08:30–11:00 = 150 → 0 công | FR-011, FR-035, FR-036 |
| BR-009 | Ngày làm việc | T2–T6, trừ ngày lễ/nghỉ bù; cộng ngày làm bù | Khi tính công | Ngày không làm việc: chấm vẫn ghi nhận nhưng không tính công, không điểm [Giả định A-42] | Ngày làm bù tính như ngày thường | Chấm Chủ nhật → ghi nhận, 0 công, 0 điểm — trừ khi có đơn làm ngày nghỉ đã duyệt (BR-038, sửa 18/11) | FR-008, FR-011, FR-012 |
| BR-010 | Hộp điểm ngẫu nhiên | Chỉ lần chấm vào hợp lệ đầu tiên, ngày làm việc, vào ≤ 09:00. Bảng mặc định: 2–4 (70%), 5–8 (25%), 10–15 (4,5%), Jackpot 50 (0,5%). Số ngẫu nhiên sinh ở server. Trần 150/người/tháng. Jackpot ≤ 1 lần/người/tháng, ≤ 5 lần/công ty/tháng | Khi chấm vào | Quay, điểm ở trạng thái Treo; cắt phần vượt trần | Đi muộn, ngày nghỉ, thiếu selfie (A-45), ngày nửa phép (A-37) → không quay | Đã có 148 điểm ngẫu nhiên trong tháng, quay ra 6 → chỉ ghi 2 | FR-014 |
| BR-011 | Điểm treo | Điểm hộp chỉ cộng vào ví khi ngày đó đủ công | Khi chấm ra / tính công | Đủ công → cộng; thiếu công → hủy, báo nhân viên | Ngày được duyệt bù công do sự cố (SC) → giữ điểm treo [Giả định A-53] | Treo 6, ra 16:00 thiếu 60 phút → hủy 6 | FR-014 |
| BR-012 | Điểm dư công | Phút dư = phút làm thực − 480. 0–10: 0; 11–30: 2; 31–60: 5; 61–90: 8; 91–120: 12; > 120: 12. Trần 12/ngày, 150/tháng. Chỉ ngày làm việc, vào/ra hợp lệ | Khi chấm ra | Ghi điểm theo bậc, cắt phần vượt trần | Ngày bù công, sự cố, nửa phép → 0 | Dư 10 → 0; dư 11 → 2; dư 75 → 8; dư 150 → 12 | FR-015 |
| BR-013 | Chuỗi đúng giờ | **Sửa 18/11 (BRD 1.7, áp dụng cho ngày từ 19/11/2026):** mỗi tháng **1 lần ❄️ đóng băng** — ngày đầu tiên trong tháng làm đứt chuỗi đang có được tự giữ chuỗi (không cộng, không điểm); lần đứt thứ hai trong tháng đứt như cũ. Đi muộn / về sớm vẫn là ngày không Đúng giờ. Ngày Đúng giờ: +1. Giữ nguyên: T7, CN, lễ, nghỉ phép duyệt (cả hoặc nửa ngày, nửa còn lại ≥ 240 phút), công tác duyệt, sự cố. Bù công được duyệt (kể cả quên / hỏng máy): giữ, tối đa 2 lần/tháng, lần 3 → đứt. Đứt về 0: đi muộn, thiếu công, vắng, đơn bị từ chối. Chuỗi luôn **tính lại từ dữ liệu ngày công**. Sửa 17/11 (BRD 1.6): chuỗi **bắt đầu** khi đạt 3 ngày liên tiếp (🔥 hiện sau tên, bắt đầu có điểm — BR-014); 1–2 ngày là "sắp bắt đầu" | Khi tính công | Cập nhật chuỗi | Không có | Chuỗi 8, vắng ngày 9 → 0; ngày 9 sau đó được duyệt bù công → chuỗi tính lại 8 | FR-016 |
| BR-014 | Điểm chuỗi | Sửa 17/11 (BRD 1.6, quy tắc điểm v2 hiệu lực 18/11/2026): **từ ngày thứ 3 của chuỗi, mỗi ngày +10**; thêm thưởng mốc 5 → 50, 10 → 100, 15 → 150, 20 → 200; sau 20 lặp chu kỳ 20 ngày (25 → +50 …). Một vòng 20 ngày ≈ 680 điểm (v1: 650). Mỗi mức của một chuỗi chỉ trả một lần. Mỗi ngày tính theo quy tắc hiệu lực ngày đó — ngày trước 18/11 theo v1 (chỉ mốc 5/10/15/20 = 50/100/200/300), không truy thu | Khi chuỗi tăng | Ghi giao dịch điểm chuỗi (nguồn "Chuỗi 🔥 ngày N") | Tính lại chuỗi không trả mức đã trả | Chuỗi 2 → 3: +10; 4 → 5: +60 (10 + 50); 24 → 25: +60 | FR-016 |
| BR-015 | Hạng chuyên cần tháng | Ngày phải đi làm = ngày làm việc − phép duyệt − công tác duyệt (tính từ ngày bắt đầu dùng app). Tỉ lệ = ngày Đúng giờ / ngày phải đi làm. Sửa 17/11 (BRD 1.6, áp dụng từ lần chốt tháng 11/2026): **chỉ xét tỉ lệ** — 💎 ≥ 90% → 200; 🥇 ≥ 80% → 120; 🥈 ≥ 70% → 50; ngày vắng, bù công chỉ là ngày không Đúng giờ (bỏ "không vắng", bỏ giới hạn bù công). Ngày sự cố (·SC) và WFH không tính vào ngày phải đi làm. Cần ≥ 10 ngày phải đi làm (tháng 11/2026: ≥ 8 ngày). Chốt một lần. (v1: 💎 100% không bù công không vắng; 🥇 ≥ 95%, ≤ 1 bù công; 🥈 ≥ 85%; mọi hạng không vắng) | Tạm tính hằng ngày; chốt sau khi hết tháng | Hiện hạng tạm tính; cộng điểm khi chốt | Đơn duyệt sau khi chốt không chốt lại [Giả định A-51] | 19/21 = 90,5% (1 vắng, 1 đi muộn) → Kim cương +200; 17/21 = 81% → Vàng +120; 15/21 = 71% → Bạc +50; tháng 11 có 9 ngày phải đi làm, 9/9 → Kim cương +200 | FR-017, FR-018 |
| BR-016 | Giới hạn cứng điểm | **Sửa 18/11 (BRD 1.8):** giới hạn cứng mới — một lần quay hộp thường ≤ 40, Jackpot ≤ 100, kỳ vọng ≤ 12 điểm/ngày, hộp ≤ 300 điểm/tháng; khi HR lưu phiên bản mới: hộp thấp nhất bắt đầu +5 … +10, Jackpot +50 … +100 với tỉ lệ ≤ 1% (phiên bản cũ giữ nguyên để tính ngày cũ). Cấu hình không được vượt: một lần quay ≤ 20 (trừ Jackpot ≤ 50); kỳ vọng hộp/ngày ≤ 8; hộp/tháng ≤ 200; dư công ≤ 15/ngày, ≤ 200/tháng; một mốc ≤ 500, chu kỳ 20 ngày ≤ 1.000; hạng ≤ 300; **tổng mọi nguồn ≤ 1.500/người/tháng**. Cấu hình mới hiệu lực từ ngày hôm sau | Khi lưu cấu hình; khi ghi điểm | Vượt → từ chối lưu; điểm vượt trần tổng không được cộng | Giới hạn cứng chỉ đổi bằng sửa code | Bảng xác suất kỳ vọng 9/ngày → từ chối | FR-020 |
| BR-017 | Sổ cái điểm | Giao dịch chỉ ghi thêm; điều chỉnh tay phải có lý do, người điều chỉnh khác người nhận; điểm không chuyển nhượng, không đổi tiền mặt | Mọi thay đổi điểm | Số dư = tổng giao dịch | Không có | +6 hộp, +50 mốc → số dư tăng 56, 2 dòng lịch sử | FR-019, FR-004 |
| BR-018 | Ngoại lệ thiết bị | HR bật cho từng người, hiệu lực tối đa 14 ngày, gia hạn được [Giả định A-43]; chấm bằng phiên SSO + IP văn phòng; bản ghi gắn nhãn | Máy không chạy Passkey | Cho chấm không cần chữ ký | Hết hạn → phải đăng ký thiết bị | Bật 14 ngày từ 13/11 → hết hạn 27/11 | FR-007 |
| BR-019 | Khóa thiết bị bổ sung | Từ Phase 2, mỗi lần chấm phải ký bằng cả Passkey và khóa thiết bị đã đăng ký | Khi chấm | Thiếu/sai khóa thiết bị → từ chối "Thiết bị chưa được đăng ký" | Ngoại lệ thiết bị | Passkey đồng bộ sang máy tính, không có khóa → từ chối | FR-021, FR-008, FR-009 |
| BR-020 | Selfie | Một ảnh khi chấm vào đầu ngày; nén ~200 KB; chỉ HR xem; tự xóa sau 60 ngày | Lần chấm vào đầu ngày (từ Phase 2) | Lưu ảnh kèm lần chấm | Không cho quyền camera → nhận lần chấm, gắn cờ "Thiếu selfie", không quay hộp [Giả định A-45] | Ảnh chụp 16/11 → tự xóa sau 15/01/2027 | FR-022, FR-023 |
| BR-021 | Đồng ý nội quy & dữ liệu | Phải xác nhận nội quy chấm công và điều khoản dữ liệu trước khi chấm (từ Phase 2, áp dụng cả người đã đăng ký) | Lần mở app đầu tiên sau khi nội quy có hiệu lực | Chưa đồng ý → không có nút chấm, chỉ có liên hệ HR | Không có | Chưa đồng ý → không chấm được | FR-024 |
| BR-022 | Bù công | Tạo trong 3 ngày làm việc kể từ ngày cần bù [Giả định A-46]; giờ đề nghị trong khung chấm của ngày đó (05:00–24:00 từ 19/11/2026; trước đó 07:30–20:00); ngày nghỉ có đơn làm ngày nghỉ (chờ / đã duyệt) được bù công như ngày làm việc (sửa 18/11); ngày bù không có điểm hộp, điểm dư công; giữ chuỗi trong hạn mức 2 lần/tháng | Khi tạo / duyệt đơn | Ngoài điều kiện → chặn tạo | Sự cố (BR-024) không tính hạn mức | Cần bù 16/11 (T2), tạo 20/11 (T6, ngày làm việc thứ 4) → chặn | FR-025, FR-026 |
| BR-023 | ~~Chấm hộ~~ — **Bỏ 16/11/2026** | Không ai (kể cả HR) chấm vào / ra thay người khác. Quên / hỏng / hết pin điện thoại → nhân viên tạo đơn bù công (BR-022) | — | — | — | E quên máy 16/11 → không chấm, tạo đơn bù công vào 08:20 / ra 17:40 → HR duyệt → X·BC | ~~FR-027~~ → FR-025 |
| BR-024 | Sự cố | HR khai báo khung giờ, phạm vi; người bị ảnh hưởng được bù công hàng loạt theo giờ HR xác nhận (mặc định 08:30 / 17:30); không tính hạn mức bù công; giữ chuỗi; không quay bù hộp điểm | Khi khai báo sự cố | Ghi ký hiệu SC | Không có | Sự cố 08:00–08:40 ngày 16/11 → 20 người bù vào 08:30, chuỗi giữ | FR-028 |
| BR-025 | Nghỉ phép | Cả ngày / nửa sáng / nửa chiều; không trùng ngày với đơn khác đang chờ hoặc đã duyệt; nửa phép + làm ≥ 240 phút → 0,5 công + 0,5 phép; chưa kiểm số dư trong hạn | Khi tạo / duyệt | Trùng → chặn tạo | Số dư phép: sau hạn (FR-049, Q-06) | Nửa sáng 17/11 duyệt, làm 13:00–17:30 = 270 phút → 0,5 công + P½ | FR-033, FR-026 |
| BR-026 | Công tác | Ngày công tác được duyệt = 1 công, ký hiệu CT, **không chấm công** — ghi đủ giờ làm theo quy định (mặc định 08:30–17:30), giữ chuỗi, không điểm hộp / dư công (sửa 16/11/2026) | Đơn công tác đã duyệt | Nút Chấm thay bằng "Hôm nay bạn đi công tác — không cần chấm công"; chấm bị chặn | Không có | Công tác 17–18/11 → hai ngày CT, giờ 08:30–17:30 | FR-034, FR-011 |
| BR-033 | Làm việc tại nhà (WFH) | Đơn WFH cả ngày / buổi sáng / buổi chiều, không lùi ngày, không trùng buổi với đơn khác. Đã duyệt: buổi WFH **không chấm công**, ghi đủ giờ làm của buổi đó (cả ngày 08:30–17:30 = 1 công, ký hiệu WFH; một buổi = 0,5 công, ký hiệu WFH½ — buổi còn lại chấm ở Wi-Fi văn phòng như thường, đủ 4 tiếng → 1 công). Giữ chuỗi; không tính vào ngày phải đi làm của hạng; không có hộp điểm cho buổi WFH (PO 14/11, sửa 16/11/2026) | Đơn WFH đã duyệt | Cả ngày: chặn chấm "Hôm nay bạn làm việc tại nhà — không cần chấm công"; một buổi: chấm buổi kia ở văn phòng (4G bị chặn) | Không có | WFH sáng 19/11, chiều vào 13:00 ra 17:30 ở văn phòng → WFH½, 1 công | FR-033, FR-011, FR-016, FR-017 |
| BR-027 | Trạng thái đơn | Chờ duyệt → Đã duyệt / Từ chối (lý do bắt buộc) / Đã hủy (người tạo, khi đang chờ). Duyệt → tính lại công, chuỗi | Mọi thao tác trên đơn | Theo bảng 2.3.2 | Không có | Từ chối không nhập lý do → không lưu | FR-026 |
| BR-028 | Telegram | Chỉ gửi cho người đã tự liên kết; nội dung tối thiểu (tên gọi, giờ, điểm, chuỗi); không gửi selfie, lý do nghỉ, IP; gửi chạy nền, chờ tối đa 3 giây, lỗi bỏ qua; mã liên kết một lần, hết hạn 10 phút | Mỗi sự kiện thông báo | Gửi tin | Telegram không truy cập được → chỉ có thông báo trong app | Mã tạo 08:00, dùng 08:12 → "Mã hết hạn" | FR-030, FR-031, FR-032, FR-038 |
| BR-029 | Đổi quà | Giá điểm = giá bán ÷ 100, làm tròn lên bội số 10; không đổi món phụ thu và món "Tạm hết"; tối đa 2 món/người/ngày; phiếu 15 phút giữ điểm; quầy xác nhận mới trừ; hết hạn trả điểm; không trả thêm tiền | Khi tạo / xác nhận phiếu | Theo quy tắc | Không có | Bánh bao 1 trứng cút 17.000 đ → 170 điểm; số dư 150 đổi món 200 → chặn | FR-039, FR-040 |
| BR-030 | Ngân sách điểm | Chi phí = điểm đã đổi × 100 đ; cảnh báo khi đạt 80% ngân sách tháng; khi đạt 100% làm theo lựa chọn của Admin (chỉ cảnh báo / tạm dừng hộp điểm tới tháng sau) | Khi tính báo cáo / khi ghi điểm | Cảnh báo / tạm dừng | Chấm công không bao giờ bị dừng | Ngân sách 5.000.000 đ, đã đổi 41.000 điểm = 4.100.000 đ (82%) → cảnh báo | FR-041, FR-020 |
| BR-031 | Giờ Việt Nam | Thời gian lưu theo UTC; mọi phép tính ngày, giờ, đúng giờ theo Asia/Ho_Chi_Minh | Mọi phép tính thời gian | Ngày công cắt lúc 00:00 giờ Việt Nam | Không có | Chấm lúc 01:21 UTC → 08:21 giờ VN, Đúng giờ | FR-011 |
| BR-032 | Phạm vi dữ liệu | Nhân viên chỉ xem dữ liệu của mình; HR xem toàn bộ dữ liệu công; mọi kiểm tra ở server | Mọi yêu cầu đọc/ghi | Sai phạm vi → 403, không trả dữ liệu | Không có | Nhân viên gọi ví của người khác → 403 | FR-002, FR-019, FR-023, FR-035, FR-036 |
| BR-034 | Người duyệt đơn | **Sửa 18/11 (BRD 1.8, ADR-020):** một nhân viên có thể nhiều phân công, mỗi phân công một quản lý trực tiếp — **quản lý của bất kỳ phân công nào** đều duyệt được; người duyệt hiển thị cho nhân viên là quản lý ở phân công chính. Đơn của một người chỉ do **quản lý trực tiếp hiện tại** của người đó duyệt / từ chối (HR không duyệt). HR gán quản lý ở FR-048; không tự làm quản lý của mình, tuyến quản lý không tạo vòng. Đổi quản lý khi đơn đang chờ → đơn chuyển sang quản lý mới | Khi duyệt / từ chối; khi HR gán quản lý | Người khác duyệt → 403 "Chỉ quản lý trực tiếp của nhân viên này mới duyệt được đơn"; chọn chính mình / tạo vòng → báo lỗi tại ô | Chưa có quản lý: đơn vẫn gửi được, nằm chờ tới khi HR gán (người tạo được báo) | C có quản lý M → M duyệt được, HR và quản lý khác bị chặn; BOD → M → C: chọn C làm quản lý của BOD → chặn | FR-026, FR-048 |
| BR-035 | Onboarding trước khi chấm công | **Sửa 18/11 (BRD 1.8):** điều kiện "đủ" xét trên **phân công chính** (công ty, phòng ban, vị trí, quản lý — BOD / người miễn chấm công được trống quản lý); đã onboarding thì phải còn ít nhất một phân công. Chưa "Hoàn tất onboarding" (đủ công ty, phòng ban thuộc công ty đó, vị trí, manager — BOD được trống manager) thì không đăng ký thiết bị, HR không duyệt thiết bị / bật ngoại lệ. Người đã đăng ký thiết bị trước 16/11/2026 coi như đã onboarding | Đăng ký / duyệt thiết bị, bật ngoại lệ | Báo "Hồ sơ chưa được HR hoàn tất — liên hệ HR" | Không có | C đăng nhập lần đầu → Chờ onboarding → HR chọn đủ 4 mục, bấm Hoàn tất → C đăng ký thiết bị → HR duyệt | FR-005, FR-006, FR-007, FR-048 |
| BR-036 | Kỳ công & chốt công | Kỳ công tháng M = 28/(M−1) → 27/M; chốt công hết ngày 27, từ ngày 28 là kỳ mới. Từ ngày 28, mọi ngày của kỳ đã chốt bị khoá: không tạo, hủy, duyệt / từ chối đơn có ngày thuộc kỳ đó, không khai báo sự cố cho ngày đó; manager phải duyệt trước hết ngày 27. Chỉ áp cho bảng công, Excel, lịch công; hạng chuyên cần, trần điểm tháng, ngân sách quà vẫn theo tháng dương lịch | Mọi thao tác đơn, sự cố | Báo "Kỳ công đến dd/MM/yyyy đã chốt"; đơn còn chờ của kỳ cũ hiện "Quá hạn chốt công" | Không có | Đơn nghỉ 27/11 còn chờ: 27/11 duyệt được; 28/11 → khoá | FR-025, FR-026, FR-028, FR-033, FR-034, FR-035 → FR-037 |
| BR-037 | Vinh danh không xếp hạng | "Người chuyên cần nhất" = **mọi người đạt 💎 Kim cương** (BR-015 — từ 17/11: ≥ 90% ngày Đúng giờ) — ngưỡng cố định, không giới hạn số người. Trang chỉ có tên người đạt; không bao giờ hiện người không đạt, không số thứ tự, không tỉ lệ / số ngày của từng người. Xếp theo tên gọi (từ cuối của họ tên), bảng chữ cái tiếng Việt. Tháng này: hạng tạm tính (FR-017); tháng trước: snapshot đã chốt (FR-018). Người đạt nhưng tự ẩn tên chỉ được đếm ("và N người khác chọn ẩn tên"). Mặc định hiện tên [Giả định A-56 — PO xác nhận]; chỉ chính người đó đổi. BOD (không chấm công) xem được, không có tên. Số liệu tập thể (cả công ty đúng giờ x% số ngày) chỉ hiện khi > 0 | Mở trang Vinh danh tháng | Danh sách theo quy tắc trên | Chưa ai đạt: câu khích lệ, không nêu tên ai | 3 người Kim cương (An, Bình, Cường — Cường ẩn tên), 20 người khác → hiện "An, Bình" + "và 1 người khác chọn ẩn tên" | FR-051 |
| BR-038 | Làm ngày nghỉ | Thêm 18/11 (BRD 1.7): đi làm Chủ nhật, ngày lễ, nghỉ bù chỉ được tính khi có **đơn làm ngày nghỉ đã duyệt** (FR-052). Chấm như ngày thường (Wi-Fi văn phòng + selfie, một lần vào, một lần ra). **Tính công**: công theo buổi như BR-008 (ký hiệu LC), không áp cho ngày lễ / nghỉ bù (đã là 1 công). **Tăng ca**: phút làm thực từ lúc vào tới lúc ra (tối đa đóng chấm) trừ nghỉ trưa, ghi cột "Phút tăng ca ngày nghỉ" (TC), không cộng công; ngày lễ vẫn L = 1 công. Ngày nghỉ không hộp điểm, không dư công, chuỗi giữ, không tính vào hạng. Một đơn chờ / đã duyệt mỗi người mỗi ngày | Khi tạo đơn / tính công | Không có đơn duyệt → chấm vẫn ghi nhận, 0 công | Tăng ca ngày thường (sau 17:30) chưa có đơn — chỉ là phút dư cộng điểm (BR-012) | CN 22/11 có đơn Tăng ca, chấm 07:00–12:00 → TC, 300 phút, 0 công; có đơn Tính công, 08:30–17:30 → LC, 1 công | FR-052, FR-011, FR-036 |
| BR-039 | Mật khẩu & phiên đăng nhập (Phase demo) | Thêm 18/11 (BRD 1.8, ADR-018): mật khẩu ≥ 8 ký tự, có chữ và số, lưu dạng băm (không ai đọc được); sai **5 lần liên tiếp** → khoá tạm **15 phút**; câu báo lỗi giống nhau dù email có hay không có tài khoản. Access token sống **12 giờ**, không có refresh token; đổi / đặt lại mật khẩu hoặc Admin khoá tài khoản → mọi token cũ của người đó hết hiệu lực ngay | Khi đăng nhập, mỗi lần gọi | Sai → "Email hoặc mật khẩu không đúng"; khoá tạm → "Sai mật khẩu quá 5 lần — thử lại sau N phút"; tài khoản bị khoá → "Tài khoản đã bị khoá — liên hệ Admin" | Quên mật khẩu: nhờ Admin đặt lại (không có email tự đặt lại ở bản demo) | Sai lần 5 lúc 09:00 → 09:10 đúng mật khẩu vẫn bị từ chối, 09:15 đăng nhập được | FR-054, FR-055 |

## PHẦN 4. NON-FUNCTIONAL REQUIREMENTS

### 4.1 Quality Requirements
| ID | Nhóm | Yêu cầu (đo được) | Điều kiện đo | REQ |
|---|---|---|---|---|
| NFR-001 | Performance | Từ khi xác thực xong vân tay tới khi hiện biên nhận ≤ 3 giây (p95); các trang khác ≤ 3 giây | 100 người chấm vào trong 15 phút cao điểm (08:15–08:30) [Giả định A-47] | REQ-05 |
| NFR-002 | Security | HTTPS; IP chỉ lấy từ proxy tin cậy; Passkey yêu cầu xác thực người dùng; challenge một lần; phân quyền kiểm ở server; selfie chỉ HR; bí mật (mã bot, khóa) trong biến môi trường; webhook Telegram kiểm mã bí mật; mạng văn phòng: VPN công ty không ra Internet bằng IP văn phòng (IT, REQ-37) | Rà bảo mật trước 16/11 | REQ-02, REQ-04, REQ-06, REQ-17, REQ-35, REQ-37 |
| NFR-003 | Availability | ≥ 99% thời gian trong giờ làm việc (07:30–20:00, T2–T6) [Giả định A-49]; khi gián đoạn dùng quy trình sự cố (FR-028) | Đo hằng tháng | REQ-39 |
| NFR-004 | Scalability | Phục vụ tới 150 người dùng không cần đổi kiến trúc | Dữ liệu 2 năm | REQ-01 |
| NFR-005 | Reliability | Lần chấm đã hiện biên nhận không bao giờ mất; bấm trùng không tạo bản ghi trùng; điểm ghi theo giao dịch (không trừ/cộng trùng); sao lưu database hằng ngày, giữ 30 ngày [Giả định A-48] | Kiểm tra khi UAT | REQ-05, REQ-23, REQ-26 |
| NFR-006 | Usability | Tiếng Việt; thiết kế cho điện thoại trước; chấm vào ≤ 3 thao tác (mở app → bấm Chấm → vân tay), ≤ 4 khi có selfie; lời báo lỗi chỉ rõ cách xử lý | UAT với 5–10 người | REQ-18, REQ-05 |
| NFR-007 | Compatibility | iPhone iOS ≥ 16.4 (Safari, **bắt buộc cài lên màn hình chính** để giữ khóa thiết bị), Android ≥ 9 (Chrome); màn hình HR/Admin dùng được trên máy tính (Chrome, Edge) | Thử trên ≥ 1 iPhone + ≥ 1 Android trước khi dùng thử 13/11 | REQ-03, REQ-04, REQ-35 |
| NFR-008 | Privacy | Ảnh selfie và liên kết Telegram là dữ liệu cá nhân: có điều khoản đồng ý (FR-024), chỉ HR xem ảnh, xóa ảnh sau 60 ngày, Telegram chỉ nội dung tối thiểu; server không nhận dữ liệu sinh trắc | Rà trước 15/11 | REQ-08, REQ-29, REQ-36 |

### 4.2 Platform Decisions — Ba quyết định nền tảng
| Quyết định | Lựa chọn | Ghi chú |
|---|---|---|
| Lưu dữ liệu | Có — PostgreSQL | Chuẩn công ty, deploy Coolify |
| Đăng nhập | Fado SSO + Passkey gắn thiết bị (ký mỗi lần chấm) | Passkey gắn tên miền `attendance.fadoai.com` |
| Lưu ảnh, tệp | Có — ảnh selfie JPEG ~200 KB, storage nội bộ, tự xóa sau 60 ngày | Từ Phase 2 |

### 4.3 Legacy Data, Backup & Retention
- **Dữ liệu cũ:** không chuyển dữ liệu từ máy chấm công cũ. Máy cũ chạy song song tới 18/11 và giữ làm dự phòng thêm 2 tuần [Giả định A-38]; bảng công tháng 11/2026 ghép thủ công (máy cũ trước ngày dùng app + Excel của app) — Q-23.
- **Sao lưu:** database hằng ngày, giữ 30 ngày [Giả định A-48].
- **Thời hạn lưu:** selfie 60 ngày; dữ liệu chấm công, đơn, điểm, nhật ký tối thiểu 2 năm [Giả định A-52].

## PHẦN 5. ACCEPTANCE CRITERIA

### 5.1 Acceptance Criteria
| ID | FR | Tình huống | Given | When | Then | BR |
|---|---|---|---|---|---|---|
| AC-001 | FR-001 | Đăng nhập lần đầu | Người có tài khoản Fado SSO, chưa từng dùng app | Mở attendance.fadoai.com và đăng nhập SSO | Vào màn hình Chấm công, hiện đúng tên; hồ sơ có vai trò Nhân viên | — |
| AC-002 | FR-001 | SSO từ chối | Tài khoản SSO bị khóa | Đăng nhập | Thấy "Không đăng nhập được, vui lòng thử lại"; không có phiên | — |
| AC-003 | FR-002 | Gán vai trò | Admin A, nhân viên B chỉ có vai trò Nhân viên | A gán vai trò HR cho B | B tải lại app thấy menu HR; nhật ký có dòng "A gán HR cho B" | — |
| AC-004 | FR-002 | Gọi chức năng không có quyền | Nhân viên B không có vai trò HR | B gọi trực tiếp API duyệt thiết bị | Server trả 403; không có thay đổi dữ liệu | BR-032 |
| AC-005 | FR-003 | Cài app | iPhone iOS 17, Safari | Thêm attendance.fadoai.com vào màn hình chính rồi mở | App mở toàn màn hình, vào thẳng màn hình Chấm công | — |
| AC-006 | FR-003 | Mất mạng | App đã cài, điện thoại tắt mạng | Mở app | Hiện "Không có kết nối — chấm công cần Internet"; nút Chấm bị khóa | — |
| AC-007 | FR-004 | Ghi nhật ký | HR duyệt thiết bị của nhân viên C | Admin mở Nhật ký, lọc theo C | Có dòng: người duyệt, thời điểm, "Chờ duyệt → Đang dùng" | BR-017 |
| AC-008 | FR-004 | Không sửa được nhật ký | Admin đang xem nhật ký | Tìm cách sửa/xóa một dòng (giao diện hoặc API) | Không có chức năng; API trả 403/405; dòng giữ nguyên | BR-017 |
| AC-009 | FR-005 | Đăng ký thành công | Nhân viên chưa có thiết bị, iPhone có FaceID | Bấm "Đăng ký thiết bị này", xác thực FaceID | Thiết bị "Chờ duyệt"; HR thấy trong danh sách chờ | — |
| AC-010 | FR-005 | Hủy xác thực | Nhân viên đang đăng ký | Bấm Hủy ở hộp thoại vân tay | Thấy "Bạn đã hủy đăng ký"; không có thiết bị mới | — |
| AC-011 | FR-006 | Duyệt thiết bị | Thiết bị của C "Chờ duyệt"; HR là người khác C | HR bấm Duyệt | Thiết bị "Đang dùng"; C chấm vào được | — |
| AC-012 | FR-006 | Thay máy | C có máy A "Đang dùng", đăng ký máy B | HR duyệt máy B | Máy A "Đã thu hồi"; chấm bằng máy A bị từ chối "Thiết bị đã bị thu hồi" | BR-002 |
| AC-013 | FR-006 | Tự duyệt | Thuận (HR) có thiết bị "Chờ duyệt" | Thuận bấm Duyệt thiết bị của mình | Báo "Không được tự duyệt cho chính mình"; thiết bị giữ "Chờ duyệt"; nhật ký ghi lần thử | BR-001 |
| AC-014 | FR-007 | Bật ngoại lệ | Máy của D không hỗ trợ Passkey | HR bật ngoại lệ thiết bị 14 ngày cho D; D chấm vào trên Wi-Fi văn phòng | Lần chấm được ghi, gắn nhãn "Ngoại lệ thiết bị" | BR-018 |
| AC-015 | FR-007 | Ngoại lệ hết hạn | Ngoại lệ của D bật 13/11, hiệu lực 14 ngày | D chấm vào ngày 28/11 | Bị từ chối, yêu cầu đăng ký thiết bị hoặc liên hệ HR | BR-018 |
| AC-016 | FR-008 | Chấm vào thành công | Thiết bị đã duyệt, Wi-Fi văn phòng, T5 08:21 | Bấm Chấm vào, xác thực vân tay | Trong ≤ 3 giây hiện "Chấm vào 08:21", lời chúc, hộp điểm, chuỗi | — |
| AC-017 | FR-008 | Thiết bị chưa duyệt | Thiết bị "Chờ duyệt" | Bấm Chấm vào | Báo "Thiết bị đang chờ HR duyệt"; không ghi | BR-003 |
| AC-018 | FR-008 | Dùng lại chữ ký | Có một chữ ký hợp lệ đã dùng lúc 08:21 | Gửi lại đúng chữ ký đó lúc 08:22 | Báo "Xác thực thất bại"; không có bản ghi mới | BR-004 |
| AC-019 | FR-008 | Chấm vào lần 2 | Đã chấm vào 08:21 | Bấm Chấm vào lúc 08:25 | Báo "Bạn đã chấm vào lúc 08:21"; không có bản ghi mới, không quay hộp | BR-006 |
| AC-020 | FR-009 | Chấm ra thành công | Vào 08:21 | Chấm ra 17:40 | Hiện "Ra 17:40 · làm 8 giờ 19 phút", lời tạm biệt | BR-007 |
| AC-021 | FR-009 | Chưa chấm vào | Hôm nay chưa chấm vào | Bấm Chấm ra | Báo "Bạn chưa chấm vào hôm nay — tạo đơn bù công"; không ghi | — |
| AC-022 | FR-009 | Chấm ra lần 2 | Vào 08:30, ra 17:40 (dư 10 phút, 0 điểm) | Chấm ra lần nữa lúc 18:15 | Giờ ra 18:15, dư 45 phút; ví tăng 5 điểm dư công (giao dịch điều chỉnh) | BR-006 |
| AC-023 | FR-010 | Dùng 4G | Thiết bị hợp lệ, đang dùng 4G | Bấm Chấm vào | Báo "Bạn chưa kết nối Wi-Fi Fado"; không ghi | BR-005 |
| AC-024 | FR-010 | Dùng VPN công ty | IP đi ra của VPN có trong danh sách chặn | Bấm Chấm vào | Bị từ chối như AC-023 | BR-005 |
| AC-025 | FR-010 | Giả header IP | Gửi yêu cầu chấm có header X-Forwarded-For là IP văn phòng, từ mạng ngoài | Server xử lý | Server dùng IP do proxy gắn (IP thật bên ngoài) → từ chối | BR-005 |
| AC-026 | FR-010 | Thêm IPv6 | Admin thêm dải IPv6 của văn phòng | Nhân viên chấm từ IPv6 trong dải đó | Lần chấm hợp lệ | BR-005 |
| AC-027 | FR-011 | Linh hoạt sớm | Ngày làm việc | Vào 08:00, ra 17:00 | 480 phút, trạng thái Đúng giờ, 1 công | BR-008 |
| AC-028 | FR-011 | Linh hoạt muộn | Ngày làm việc | Vào 09:00, ra 18:00 | 480 phút, Đúng giờ, 1 công | BR-008 |
| AC-029 | FR-011 | Đi muộn đủ giờ | Ngày làm việc | Vào 09:05, ra 18:10 | 485 phút, Đi muộn, 1 công | BR-008 |
| AC-030 | FR-011 | Vào trước 07:30 | Ngày làm việc | Vào 07:10, ra 16:30 | Giờ vào ghi 07:10; phút làm thực 480 (tính từ 07:30); Đúng giờ | BR-007 |
| AC-031 | FR-011 | Ra sau 20:00 | Ngày làm việc | Vào 08:30, ra 20:30 | 630 phút (tính tới 20:00); cờ "Ra sau 20:00" cho HR | BR-007 |
| AC-032 | FR-011 | Nửa ngày | Ngày làm việc, không có đơn | Vào 08:30, ra 13:30 | 240 phút → 0,5 công, ký hiệu ½ | BR-008 |
| AC-033 | FR-011 | Dưới 4 tiếng | Ngày làm việc, không có đơn | Vào 08:30, ra 11:00 | 150 phút → 0 công; HR thấy số phút | BR-008 |
| AC-034 | FR-011 | Quên chấm ra | Có vào 08:20, không chấm ra | Hết 23:59 | Ngày ở trạng thái Thiếu chấm ra | BR-008 |
| AC-035 | FR-011 | Múi giờ | Server chạy giờ UTC | Nhân viên chấm vào lúc 01:21 UTC | Biên nhận và bảng công ghi 08:21; trạng thái Đúng giờ | BR-031 |
| AC-036 | FR-012 | Ngày lễ | Admin khai 01/01/2027 là ngày lễ | Nhân viên không chấm ngày đó | Ngày đó là Lễ, không phải Vắng; chuỗi giữ | BR-009 |
| AC-037 | FR-012 | Ngày làm bù | Admin khai một Thứ 7 là ngày làm bù | Nhân viên chấm 08:20–17:30 ngày đó | Ngày được tính như ngày làm việc, Đúng giờ | BR-009 |
| AC-038 | FR-012 | Chấm Chủ nhật | Chủ nhật không phải ngày làm bù | Nhân viên chấm vào 09:00 | Ghi nhận, báo "Hôm nay không phải ngày làm việc"; 0 công, không hộp điểm | BR-009 |
| AC-039 | FR-013 | Lời chúc sáng | Chuỗi hiện 8 ngày | Chấm vào đúng giờ | Lời chúc có tên, "🔥 8 ngày" và số điểm vừa mở | — |
| AC-040 | FR-013 | Lời tạm biệt | Vào 08:21 | Chấm ra 17:45 | Lời tạm biệt có giờ làm "8 giờ 24 phút" | — |
| AC-041 | FR-013 | Kho câu trống | Admin xóa hết câu chúc | Nhân viên chấm vào | Hiện câu mặc định của hệ thống, không báo lỗi | — |
| AC-042 | FR-014 | Mở hộp | Ngày làm việc, chưa chấm hôm nay | Chấm vào 08:21 | Hiệu ứng mở hộp; số điểm nằm trong bảng xác suất; ví hiện điểm "Treo" | BR-010 |
| AC-043 | FR-014 | Đi muộn không có hộp | Ngày làm việc | Chấm vào 09:10 | Có lời chúc, không có hộp điểm | BR-010 |
| AC-044 | FR-014 | Chạm trần tháng | Đã nhận 148 điểm hộp trong tháng | Mở hộp ra 6 điểm | Chỉ ghi 2 điểm; hiện "Đã chạm trần điểm hộp tháng này" | BR-010 |
| AC-045 | FR-014 | Jackpot giới hạn | Nhân viên đã trúng Jackpot trong tháng | Các lần mở hộp sau trong tháng | Không bao giờ ra Jackpot (kiểm bằng 1.000 lần quay thử) | BR-010 |
| AC-046 | FR-014 | Mất điểm treo | Điểm treo 6, vào 08:30 | Chấm ra 16:30 (420 phút) | Điểm treo hủy; báo "Còn thiếu 60 phút — điểm treo đã bay mất" | BR-011 |
| AC-047 | FR-014 | Cộng điểm treo | Điểm treo 6, vào 08:30 | Chấm ra 17:30 | Ví +6 nguồn "Hộp điểm" | BR-011 |
| AC-048 | FR-015 | Dư 10 phút | Vào 08:30 | Ra 17:40 | Dư 10 phút, 0 điểm dư công | BR-012 |
| AC-049 | FR-015 | Dư 11 phút | Vào 08:30 | Ra 17:41 | +2 điểm dư công | BR-012 |
| AC-050 | FR-015 | Dư 75 phút | Vào 08:30 | Ra 18:45 | +8 điểm dư công | BR-012 |
| AC-051 | FR-015 | Trần ngày | Vào 08:30 | Ra 20:00 (dư 150 phút) | +12 điểm dư công | BR-012 |
| AC-052 | FR-015 | Trần tháng | Đã có 145 điểm dư công trong tháng | Hôm nay dư 75 phút | Chỉ ghi +5 | BR-012 |
| AC-053 | FR-015 | Ngày bù công | Ngày có giờ ra từ đơn bù công đã duyệt, dư 60 phút | Tính công | 0 điểm dư công | BR-012 |
| AC-054 | FR-016 | Đạt mốc 5 | Chuỗi 4 | Ngày làm việc tiếp theo Đúng giờ | Chuỗi 5, ví +60 (10 mỗi ngày + 50 mốc) nguồn "Chuỗi 🔥 ngày 5", hiệu ứng chúc mừng (quy tắc v2; v1: +50 "Mốc chuỗi 5") | BR-014 |
| AC-055 | FR-016 | Đứt chuỗi | Chuỗi 8 | Ngày tiếp theo vào 09:10 | Chuỗi về 0 | BR-013 |
| AC-056 | FR-016 | Nghỉ phép không đứt | Chuỗi 8 | Ngày tiếp theo nghỉ phép đã duyệt | Chuỗi giữ 8 | BR-013 |
| AC-057 | FR-016 | Tính lại sau bù công | Chuỗi 8, ngày tiếp theo bị Vắng (chuỗi về 0) | Đơn bù công cho ngày đó được duyệt | Chuỗi tính lại là 8 | BR-013 |
| AC-058 | FR-016 | Bù công lần 3 | Trong tháng đã có 2 ngày bù công giữ chuỗi; chuỗi 6 | Ngày bù công thứ 3 được duyệt | Chuỗi về 0 | BR-013 |
| AC-059 | FR-016 | Chu kỳ sau 20 | Chuỗi 24 | Ngày tiếp theo Đúng giờ | Chuỗi 25, ví +60 (10 + mốc chu kỳ 50; v1: +50) | BR-014 |
| AC-060 | FR-016 | Không trả mốc 2 lần | Chuỗi đã nhận mốc 10 | Chuỗi được tính lại do một đơn bù công cũ được duyệt | Không có giao dịch mốc 10 thứ hai | BR-014 |
| AC-139 | FR-016 | Bắt đầu chuỗi (BRD 1.6) | Chuỗi 2 (chưa bắt đầu, chưa có điểm chuỗi) | Ngày làm việc tiếp theo Đúng giờ | Chuỗi 3, ví +10 nguồn "Chuỗi 🔥 ngày 3"; trang Tôi hiện 🔥 3 sau tên; thẻ chuỗi: "+10 điểm mỗi ngày · Mốc 5: +50 (còn 2)" | BR-013, BR-014 |
| AC-140 | FR-016 | Đổi quy tắc không áp dụng ngược | Chuỗi 7 vào ngày 17/11 (đã nhận mốc 5 = +50 theo v1) | Ngày 18/11 Đúng giờ (quy tắc v2 có hiệu lực) | Chuỗi 8, ví +10; không có giao dịch cho mức 3, 4, 6, 7 (trước 18/11) | BR-014 |
| AC-061 | FR-017 | Hạng tạm tính | Tháng có 21 ngày phải đi làm; đến nay 10/10 ngày Đúng giờ | Mở Thành tích | Hiện "💎 Kim cương (tạm tính)" | BR-015 |
| AC-062 | FR-017 | Còn thiếu để lên hạng | Tháng 21 ngày phải đi làm; 8/10 ngày Đúng giờ (80%) | Mở Thành tích | Hiện "🥇 Vàng (tạm tính)", "80% đúng giờ" và "Đúng giờ thêm 11 ngày còn lại → 💎 Kim cương" (19/21) (v1: 9/10 → Bạc) | BR-015 |
| AC-063 | FR-018 | Chốt một lần | Tháng 11 chưa chốt | Yêu cầu đầu tiên ngày 01/12, rồi mở app lại | Tháng 11 "Đã chốt", điểm hạng cộng một lần; lần mở sau không cộng thêm | BR-015 |
| AC-064 | FR-018 | Ngưỡng tháng đầu | Tháng 11: 9 ngày phải đi làm, 9/9 Đúng giờ, không bù công | Chốt tháng 11 | Kim cương, +200 | BR-015 |
| AC-065 | FR-018 | Không đủ ngày | Tháng 11: 7 ngày phải đi làm | Chốt tháng 11 | Không xét hạng, 0 điểm hạng | BR-015 |
| AC-066 | FR-018 | Hạng Vàng | 21 ngày phải đi làm, 17 Đúng giờ (81%), 1 bù công, 1 vắng, 2 đi muộn | Chốt tháng | Vàng, +120 (BRD 1.6; v1: 20 Đúng giờ + 1 bù công → Vàng) | BR-015 |
| AC-141 | FR-017, FR-018 | Vắng không còn mất hạng (BRD 1.6) | 21 ngày phải đi làm, 19 Đúng giờ, 1 vắng, 1 đi muộn | Chốt tháng | 90,5% → Kim cương, +200 | BR-015 |
| AC-142 | FR-017, FR-018 | Ngày sự cố không mất hạng | 18 ngày Đúng giờ + 2 ngày HR bù do sự cố (·SC) | Chốt tháng | 18 ngày phải đi làm, 100% → Kim cương (PROPOSAL A.14 "không mất điểm hạng") | BR-015, BR-024 |
| AC-143 | FR-011 | Vào buổi chiều (v3) | Thứ 2 23/11, không có đơn | Chấm vào 12:30, ra 17:30 | ½ — 0,5 công; buổi chiều không đi muộn (vào trước 13:00); ra 21:00 cũng chỉ 0,5 | BR-008 |
| AC-144 | FR-011 | Chỉ làm buổi sáng (v3) | Thứ 2 23/11 | Chấm vào 08:30, ra 12:30 | ½ — 0,5 công, 210 phút; có đơn nghỉ phép buổi chiều đã duyệt và làm 08:30–12:00 → P½, 0,5 công | BR-008 |
| AC-145 | FR-011 | Đi muộn / về sớm chỉ đánh dấu (v3) | Thứ 2 23/11 | (a) 10:16–17:30; (b) 07:30–16:30 | (a) M, 1 công, "Đi muộn 1 giờ 46 phút"; (b) M, 1 công, về sớm 60 phút, 420 phút làm (tính từ 08:30); cả hai không Đúng giờ | BR-007, BR-008 |
| AC-146 | FR-008, FR-009 | Khung chấm 05:00–24:00 | Từ 19/11/2026 | Bấm Chấm lúc 04:59 / 05:00 / 23:59 / 00:30 | 04:59 và 00:30: nút khoá, báo "Ngoài thời gian làm việc — chấm công được từ 05:00–24:00"; 05:00 và 23:59 chấm được (vẫn kiểm Wi-Fi văn phòng + selfie) | BR-007 |
| AC-147 | FR-009 | Hỏi lại khi ra sớm | 14:00 ngày làm việc, đã chấm vào | Bấm Chấm ra | Hộp "Bạn đang ra sớm" với Vẫn chấm ra / Nghỉ buổi chiều — tạo đơn / Quay lại; chỉ ghi lần ra khi chọn Vẫn chấm ra | BR-006 |
| AC-148 | FR-052 | Làm Chủ nhật có đơn | CN 22/11 | (a) không có đơn, chấm 08:30–17:30; (b) đơn Tính công đã duyệt; (c) đơn Tăng ca đã duyệt, chấm 07:00–12:00; (d) tạo đơn Tính công cho ngày lễ | (a) 0 công, không ký hiệu; (b) LC, 1 công; (c) TC, 0 công, 300 phút tăng ca trên bảng công; (d) chặn "chọn Tăng ca" | BR-038 |
| AC-149 | FR-053 | Gỡ lần chấm nhầm | E chấm ra nhầm lúc 10:05 | HR (hoặc Admin) mở ngày công của E, bấm Gỡ lần chấm ra, nhập lý do | Lần ra hiện "Đã gỡ / thay thế", nhật ký ghi lý do; E chấm ra lại được; HR gỡ của chính mình / ngày thuộc kỳ đã chốt → bị chặn | BR-006, BR-001, BR-036 |
| AC-150 | FR-048, FR-002 | Miễn chấm công do HR bật | BOD B chưa được đánh dấu; HR bật Miễn chấm công cho nhân viên N | HR lưu hồ sơ | N không còn nút Chấm, không tab Thành tích, không có trong bảng công / hạng / vinh danh, HR cộng điểm cho N bị chặn; B (vai trò BOD) vẫn chấm công như thường cho tới khi HR bật | ADR-016 |
| AC-151 | FR-016 | ❄️ Đóng băng chuỗi | Chuỗi 6 ngày 20/11 | 21/11 đi muộn; 24/11 đi muộn lần nữa | 21/11 ❄️, chuỗi giữ 6; 24/11 đứt về 0; tháng 12 có lượt đóng băng mới | BR-013 |
| AC-152 | FR-054 | Access token 12 giờ | Nhân viên E có tài khoản email + mật khẩu | E đăng nhập đúng | Nhận access token chứa mã người dùng, phiên bản token, cách đăng nhập; hết hạn đúng 12 giờ sau; không có refresh token | BR-039 |
| AC-153 | FR-054 | Token không hợp lệ | Token của E | Gọi API với token đã hết hạn / bị sửa chữ ký / ký bằng khoá khác; hoặc sau khi E đổi mật khẩu, Admin khoá E | Bị từ chối (401 / về trang đăng nhập), không lộ dữ liệu | BR-039 |
| AC-154 | FR-020 | Hộp quà random v3 | Quy tắc v3 hiệu lực 19/11/2026 | Kiểm cấu hình | Hợp lệ: thường +5…+10 (70%), khá +11…+20 (24%), hiếm +21…+40 (5,5%), trúng số +50…+100 (0,5%); kỳ vọng ≈ 11 điểm/ngày | BR-016 |
| AC-155 | FR-020 | HR lưu dải điểm sai | HR mở Cấu hình điểm | Lưu: hộp thấp nhất +3; hộp thấp nhất +15; trúng số từ +40; trúng số tỉ lệ 1,5% | Từng trường hợp bị từ chối với lý do; phiên bản cũ giữ nguyên | BR-016 |
| AC-156 | FR-056 | Admin chỉ quản trị hệ thống | Tài khoản chỉ có vai trò Admin | Mở menu, gọi thẳng bảng công / báo cáo chi phí / cấu hình điểm | Thấy Wi-Fi văn phòng, Người dùng, Vai trò & quyền, Nhật ký; các trang kia → "Không có quyền" | — |
| AC-157 | FR-056, FR-020 | HR cấu hình điểm | Tài khoản vai trò HR | Mở menu | Thấy Cấu hình điểm, Lịch / nội quy / lời chúc, Nhân viên (tạo tài khoản); không thấy Wi-Fi văn phòng, Vai trò & quyền | — |
| AC-158 | FR-002, FR-056 | Vai trò ngầm định, BOD | Admin A, nhân viên U | A gán "Quản lý trực tiếp" / "Nhân viên" cho U; gán BOD cho U; A tự đổi vai trò của mình | Hai lần đầu bị chặn (vai trò tự động); gán BOD → U tự Miễn chấm công; tự đổi → chặn, ghi nhật ký | BR-001, ADR-016 |
| AC-159 | FR-056 | Vai trò tự tạo | Admin | Tạo vai trò KE_TOAN với quyền Xem bảng công + Báo cáo chi phí quà, gán cho K; bỏ quyền quản trị khỏi vai trò Admin; xoá vai trò HR | K thấy hai màn hình đó; bỏ quyền quản trị → chặn; xoá vai trò hệ thống → chặn; xoá KE_TOAN khi không ai giữ → được | — |
| AC-160 | FR-057, FR-026 | Một người hai công ty | C có phân công ở công ty A (quản lý M1) và công ty B (quản lý M2, phân công chính) | C gửi đơn nghỉ; M1 duyệt; HR chọn C làm quản lý của M1; HR đặt công ty A là con của B khi B đã là con của A | Cả M1, M2 thấy đơn, M1 duyệt được; đúng một phân công chính; tạo vòng quản lý / vòng công ty → chặn tại ô | BR-034 |
| AC-161 | FR-054 | Khoá tạm khi sai mật khẩu | E đăng nhập sai 4 lần | Sai lần 5; ngay sau đó nhập đúng; 15 phút sau nhập đúng | Lần 5 và lần đúng ngay sau bị từ chối "thử lại sau N phút"; sau 15 phút đăng nhập được, bộ đếm về 0; nhật ký có các lần sai | BR-039 |
| AC-162 | FR-054 | Nút Fado SSO ở bản demo | AUTH_SSO_LOGIN = 0 | Bấm "Đăng nhập bằng tài khoản Fado (SSO)" | Hiện thông báo "Fado SSO mở ở bản chính thức", hướng dẫn dùng email + mật khẩu; gọi thẳng /api/auth/login → về trang đăng nhập với cùng thông báo | ADR-018 |
| AC-067 | FR-019 | Lịch sử ví | Số dư 100 | Nhận +6 hộp và +50 mốc | Số dư 156; lịch sử có 2 dòng với nguồn và ngày | BR-017 |
| AC-068 | FR-019 | Xem ví người khác | Nhân viên B | Gọi API ví của C | 403; không trả dữ liệu | BR-032 |
| AC-069 | FR-020 | Kỳ vọng vượt | Admin nạp bảng xác suất có kỳ vọng 9 điểm/ngày | Lưu cấu hình | Từ chối "Vượt giới hạn cứng: kỳ vọng ≤ 8"; cấu hình cũ giữ nguyên | BR-016 |
| AC-070 | FR-020 | Một lần quay vượt | Admin đặt hộp thường tối đa 25 | Lưu cấu hình | Từ chối "Một lần quay ≤ 20" | BR-016 |
| AC-071 | FR-020 | Hiệu lực từ ngày sau | Admin lưu cấu hình hợp lệ ngày 20/11 | Nhân viên chấm 20/11 và 21/11 | 20/11 dùng cấu hình cũ, 21/11 dùng cấu hình mới; nhật ký ghi thay đổi | BR-016 |
| AC-072 | FR-020 | Trần tổng tháng | Nhân viên đã có 1.495 điểm trong tháng từ mọi nguồn | Nhận mốc chuỗi +50 | Chỉ ghi +5; lịch sử ghi "Chạm trần tổng tháng" | BR-016 |
| AC-073 | FR-021 | Passkey đồng bộ sang máy tính | Passkey của C đồng bộ sang MacBook qua iCloud; MacBook không có khóa thiết bị | Chấm vào từ MacBook trên Wi-Fi văn phòng | Từ chối "Thiết bị chưa được đăng ký"; không ghi | BR-019 |
| AC-074 | FR-021 | Đủ hai chữ ký | Điện thoại đã đăng ký cả Passkey và khóa thiết bị | Chấm vào | Lần chấm hợp lệ | BR-019 |
| AC-075 | FR-021 | Xóa dữ liệu trình duyệt | C xóa dữ liệu trang web trên điện thoại | Chấm vào | Báo cần đăng ký lại thiết bị; thiết bị mới "Chờ duyệt" sau khi đăng ký | BR-019 |
| AC-076 | FR-022 | Selfie đầu ngày | Từ Phase 2, chưa chấm hôm nay | Chấm vào | Camera trước mở; sau khi chụp, biên nhận ghi "Đã lưu ảnh" | BR-020 |
| AC-077 | FR-022 | Từ chối camera | Nhân viên từ chối quyền camera | Chấm vào 08:20 | Lần chấm được ghi, gắn cờ "Thiếu selfie"; không có hộp điểm | BR-020 |
| AC-078 | FR-022 | Chấm ra không cần selfie | Đã chấm vào có selfie | Chấm ra | Không mở camera | BR-020 |
| AC-079 | FR-023 | Quyền xem ảnh | Ngày 16/11 của C có selfie | HR mở chi tiết ngày; nhân viên B gọi API ảnh của C | HR thấy ảnh; B nhận 403 | BR-032 |
| AC-080 | FR-023 | Tự xóa 60 ngày | Ảnh chụp 16/11/2026 | HR mở chi tiết ngày 16/11 vào 16/01/2027 | Hiện "Ảnh đã hết hạn lưu"; storage không còn ảnh | BR-020 |
| AC-081 | FR-024 | Xác nhận nội quy | Nội quy có hiệu lực, C chưa xác nhận | C mở app | Hiện nội quy + điều khoản; sau khi bấm "Tôi đã đọc và đồng ý" mới có nút Chấm; thời điểm đồng ý được lưu | BR-021 |
| AC-082 | FR-024 | Không đồng ý | C chưa xác nhận | C đóng màn hình nội quy | Không có nút Chấm; có hướng dẫn liên hệ HR | BR-021 |
| AC-083 | FR-025 | Tạo đơn bù công | T2 16/11 thiếu chấm ra | T3 17/11 tạo đơn giờ ra 17:35, lý do "Quên chấm" | Đơn "Chờ duyệt"; HR thấy đơn | BR-022 |
| AC-084 | FR-025 | Quá hạn | Cần bù T2 16/11 | Tạo đơn ngày T6 20/11 (ngày làm việc thứ 4) | Chặn "Đã quá 3 ngày làm việc" | BR-022 |
| AC-085 | FR-025 | Giờ ngoài khung | — | Tạo đơn bù giờ ra 21:00 | Chặn "Giờ phải trong 07:30–20:00" | BR-022 |
| AC-086 | FR-026 | Duyệt bù công | Đơn bù giờ ra 17:35 cho ngày vào 08:30 | HR duyệt | Ngày tính lại 485 phút, ký hiệu X·BC; 0 điểm hộp/dư công; chuỗi giữ | BR-027 |
| AC-087 | FR-026 | Từ chối thiếu lý do | Có đơn "Chờ duyệt" | HR bấm Từ chối, không nhập lý do | Không lưu, yêu cầu nhập lý do | BR-027 |
| AC-088 | FR-026 | Tự duyệt đơn | Đơn của Thuận "Chờ duyệt", Thuận là HR | Thuận bấm Duyệt | Chặn "Không được tự duyệt cho chính mình" | BR-001 |
| AC-089 | FR-026 | Hủy đơn | Đơn của C "Chờ duyệt" | C bấm Hủy | Đơn "Đã hủy"; HR không còn thấy trong danh sách chờ | BR-027 |
| AC-090 | ~~FR-027~~ | ~~Chấm hộ người không có máy~~ — **Bỏ 16/11/2026** | — | — | — | ~~BR-023~~ |
| AC-091 | ~~FR-027~~ | ~~Chấm hộ người quên máy~~ — **Bỏ 16/11/2026** (thay bằng AC-130) | — | — | — | ~~BR-023~~ |
| AC-092 | ~~FR-027~~ | ~~Thiếu lý do chấm hộ~~ — **Bỏ 16/11/2026** | — | — | — | ~~BR-023~~ |
| AC-093 | ~~FR-027~~ | ~~Chấm hộ chính mình~~ — **Bỏ 16/11/2026** | — | — | — | ~~BR-001~~ |
| AC-094 | FR-028 | Sự cố toàn công ty | Server lỗi 08:00–08:40 ngày 16/11 | HR khai báo sự cố, chọn bù vào 08:30 cho 20 người không chấm được | 20 ngày có ký hiệu SC, vào 08:30; không tính hạn mức bù công; chuỗi giữ | BR-024 |
| AC-095 | FR-028 | Thiếu khung giờ | — | HR lưu sự cố không có giờ bắt đầu | Không lưu, báo lỗi tại trường | BR-024 |
| AC-096 | FR-029 | Báo lỗi | Nhân viên chấm bị lỗi | Bấm "Báo lỗi chấm công", nhập mô tả | HR thấy báo lỗi kèm giờ, thiết bị, thông báo lỗi cuối | — |
| AC-097 | FR-030 | Kết nối Telegram | Nhân viên chưa kết nối | Bấm "Kết nối Telegram", mở bot, bấm Start trong 10 phút | App hiện "Đã kết nối Telegram" | BR-028 |
| AC-098 | FR-030 | Mã hết hạn | Mã tạo lúc 08:00 | Bấm Start lúc 08:12 | Bot trả "Mã hết hạn, vui lòng tạo lại"; không liên kết | BR-028 |
| AC-099 | FR-030 | Hủy kết nối | Đã kết nối | Gõ /stop | Bot xác nhận; các lần chấm sau không gửi tin | BR-028 |
| AC-100 | FR-031 | Biên nhận | Đã kết nối | Chấm vào 08:21 | Trong ≤ 1 phút nhận tin "✅ Chấm vào 08:21" kèm điểm treo, chuỗi [Giả định A-50] | BR-028 |
| AC-101 | FR-031 | Telegram lỗi | API Telegram không phản hồi | Chấm vào | Biên nhận trong app vẫn hiện ≤ 3 giây; log ghi lỗi gửi | BR-028 |
| AC-102 | FR-031 | Không phải tôi | C nhận biên nhận một lần chấm C không làm | Bấm "Không phải tôi" | Lần chấm gắn cờ; HR nhận báo cáo | — |
| AC-103 | FR-031 | Chưa kết nối | Nhân viên chưa kết nối | Chấm vào | Không có tin Telegram nào được gửi | BR-028 |
| AC-104 | FR-032 | Chúc mừng mốc | Đã kết nối, chuỗi 9 | Ngày tiếp theo Đúng giờ | Nhận tin "🔥 10 ngày đúng giờ! +100 điểm" | BR-028 |
| AC-105 | FR-033 | Nửa ngày phép | — | Tạo đơn nửa sáng 17/11; HR duyệt; nhân viên làm 13:00–17:30 | Ngày 17/11: 0,5 công + P½; chuỗi giữ | BR-025 |
| AC-106 | FR-033 | Trùng ngày | Có đơn nghỉ 17/11 "Chờ duyệt" | Tạo đơn khác ngày 17/11 | Chặn, chỉ ra đơn bị trùng | BR-025 |
| AC-107 | FR-033 | Phép cả ngày | Chuỗi 6 | Đơn phép cả ngày 18/11 được duyệt | Ngày 18/11 ký hiệu P; chuỗi giữ 6 | BR-025 |
| AC-108 | FR-034 | Công tác | — | Đơn công tác 17–18/11 được duyệt | 2 ngày CT, mỗi ngày 1 công; chuỗi giữ; không điểm hộp/dư công | BR-026 |
| AC-109 | FR-035 | Lịch cá nhân | Tháng 11 có dữ liệu | Nhân viên mở Lịch công | Mỗi ngày có ký hiệu, giờ vào/ra đúng dữ liệu | BR-008 |
| AC-110 | FR-036 | Bảng công HR | Tháng 11 có dữ liệu | HR mở bảng công, lọc tên C | Hiện đúng ký hiệu từng ngày và Tổng công của C | BR-008 |
| AC-111 | FR-036 | Nhân viên mở bảng công | Nhân viên B | Mở đường dẫn bảng công HR | 403 | BR-032 |
| AC-112 | FR-037 | Xuất Excel | C có 3 ngày X, 1 M, 1 ½, 1 P trong tháng | HR xuất Excel tháng | File có 2 sheet theo mẫu; dòng C: Tổng công 4,5, ngày phép 1; khớp màn hình | BR-008 |
| AC-113 | FR-038 | Báo việc HR | HR đã kết nối Telegram | Nhân viên gửi đơn bù công | HR nhận tin kèm nút mở đúng đơn trong app; không có nút Duyệt trong chat | BR-028 |
| AC-114 | FR-039 | Giá điểm | Món 17.000 đ; món phụ thu 2.000 đ; món "Tạm hết" | Nhân viên mở danh mục | Món 17.000 đ giá 170 điểm; món phụ thu không có nút đổi; món tạm hết không có nút đổi | BR-029 |
| AC-115 | FR-040 | Đổi thành công | Số dư 300 | Chọn "Bánh giò & cà phê sữa" (300); quầy xác nhận trong 15 phút | Khi tạo phiếu: số dư khả dụng 0 (giữ 300); khi quầy xác nhận: trừ 300, phiếu "Đã giao" | BR-029 |
| AC-116 | FR-040 | Phiếu hết hạn | Phiếu giữ 300 điểm | Quá 15 phút không xác nhận | Phiếu "Hết hạn"; 300 điểm trở lại khả dụng | BR-029 |
| AC-117 | FR-040 | Quá 2 món/ngày | Đã đổi 2 món hôm nay | Tạo phiếu món thứ 3 | Chặn "Tối đa 2 món mỗi ngày" | BR-029 |
| AC-118 | FR-040 | Không đủ điểm | Số dư 150 | Chọn món 200 điểm | Chặn "Chưa đủ điểm"; không có lựa chọn trả thêm tiền | BR-029 |
| AC-119 | FR-040 | Xác nhận 2 lần | Phiếu đã "Đã giao" | Quầy quét lại phiếu | Báo "Phiếu đã dùng"; không trừ thêm | BR-029 |
| AC-120 | FR-041 | Cảnh báo ngân sách | Ngân sách tháng 5.000.000 đ | Điểm đã đổi trong tháng đạt 41.000 | Báo cáo hiện 4.100.000 đ (82%) và cảnh báo "Đã dùng 80% ngân sách" | BR-030 |
| AC-121 | FR-042 | Bất thường (sau hạn) | 2 tài khoản chấm từ cùng một thiết bị trong 10 giây | Hệ thống phân tích | Hai lần chấm vào hàng chờ HR; điểm ngày đó bị treo | — |
| AC-122 | FR-043 | Màn hình cấu hình (sau hạn) | Admin mở màn hình cấu hình điểm | Đổi bậc dư công hợp lệ, lưu | Lưu thành công, hiệu lực từ ngày sau; nhập vượt giới hạn cứng bị chặn | BR-016 |
| AC-123 | FR-044 | Kiosk QR (sau hạn) | Kiosk hiển thị QR | Nhân viên quét QR đã quá 60 giây | Từ chối "Mã QR đã hết hạn" | — |
| AC-124 | FR-045 | GPS phụ (sau hạn) | Nhân viên tắt vị trí | Chấm vào | Lần chấm vẫn hợp lệ; không có tọa độ | — |
| AC-125 | FR-046 | Nhắc quên chấm ra (sau hạn) | Đã chấm vào, chưa chấm ra lúc 19:30, đã kết nối Telegram | Đến 19:30 | Nhận tin nhắc chấm ra | BR-028 |
| AC-126 | FR-047 | Vinh danh (sau hạn) | Nhân viên đã chọn tham gia vinh danh | Đạt chuỗi 20 | Bot đăng lên nhóm công ty; người không tham gia không bao giờ được đăng | BR-028 |
| AC-127 | FR-048, FR-026 | Quản lý trực tiếp duyệt | C có quản lý trực tiếp M | C gửi đơn nghỉ phép | M thấy đơn và duyệt được; quản lý khác và HR không thấy, bấm duyệt (gọi thẳng) → bị chặn | BR-034, BR-001 |
| AC-128 | FR-049 | Số dư phép (sau hạn) | Quỹ phép [Chưa xác nhận — Q-06], còn 2 ngày | Tạo đơn phép năm 3 ngày | Chặn "Không đủ ngày phép (còn 2 ngày)" | BR-025 |
| AC-129 | FR-050 | Hạn dùng điểm (sau hạn) | Điểm nhận ngày 17/11/2026 | Tới 17/05/2027 chưa dùng | Điểm hết hạn; nhắc trước 14 ngày | BR-017 |
| AC-130 | FR-025, FR-026 | Quên điện thoại cả ngày (thay chấm hộ — 16/11/2026) | E quên điện thoại ở nhà ngày T2 16/11, không chấm vào / ra; không ai được chấm thay | 17/11 E tạo đơn bù công vào 08:20, ra 17:40, lý do "Quên điện thoại"; quản lý trực tiếp duyệt | Trước khi duyệt ngày 16/11 là Vắng (V); sau khi duyệt: X·BC, 1 công, không hộp điểm, không điểm dư công, chuỗi giữ (tính vào hạn mức 2 lần/tháng) | BR-022, BR-013 |
| AC-131 | FR-048, FR-026 | Chưa có / đổi quản lý | C mới vào, chưa có quản lý | C gửi đơn nghỉ 20/11; HR gán M1, rồi đổi sang M2 trước khi duyệt | Khi chưa có quản lý: đơn "Chờ duyệt", C thấy "Bạn chưa có quản lý duyệt đơn", HR thấy C trong lọc "Chưa có người duyệt đơn"; sau khi đổi: đơn ở hàng chờ M2, M1 không thấy, không duyệt được | BR-034 |
| AC-132 | FR-048 | HR onboarding | C đăng nhập lần đầu (Chờ onboarding); HR mở SCR-024 | Bấm "Hoàn tất onboarding" khi thiếu công ty / phòng ban / vị trí / manager; chọn phòng ban của công ty khác; chọn đủ + mã NV rồi Hoàn tất; thử chọn chính C làm manager, tạo vòng, mã NV trùng, sửa dòng của chính HR | Thiếu → lỗi dưới ô, không lưu; đủ → lưu người bấm, thời điểm, nhật ký; C hết "Chờ onboarding", đăng ký thiết bị được; các trường hợp sai báo lỗi, dòng của HR bị khoá | BR-035, BR-034, BR-001 |
| AC-133 | FR-026, FR-036 | Chốt công ngày 27 | C có đơn nghỉ 26/11 và 27/11 đang chờ | Ngày 27/11 manager M duyệt đơn 26/11; ngày 28/11 M duyệt đơn 27/11, C hủy đơn 27/11, C tạo đơn bù công 27/11 | 27/11 duyệt được; 28/11 cả ba bị chặn "Kỳ công đến 27/11/2026 đã chốt", đơn hiện "Quá hạn chốt công"; bảng công kỳ 12/2026 bắt đầu 28/11 | BR-036 |
| AC-134 | FR-002, FR-048 | Vai trò BOD | Admin gán vai trò BOD cho B | B mở app; HR onboarding B không chọn manager; mở bảng công | B không có nút chấm, không vào bảng công; onboarding B hoàn tất được; B (BOD) xem được bảng công nhưng không mở chi tiết ngày / selfie | BR-035, BR-020 |
| AC-135 | FR-051 | Chỉ Kim cương | Tháng này (10 ngày phải đi làm) A 10/10 đúng giờ, B 8/10 (Vàng), C 6/10 (chưa có hạng) | Mở Vinh danh tháng | Có tên A; không có B, C; không có số thứ tự, không có số ngày của A | BR-037 |
| AC-136 | FR-051 | Xếp theo tên | Kim cương: "Lê Đức", "Trần Văn Dũng", "Nguyễn Bình" | Mở Vinh danh tháng | Thứ tự Bình → Dũng → Đức (theo tên gọi, D trước Đ) | BR-037 |
| AC-137 | FR-051 | Tự ẩn tên | C đạt Kim cương, bấm "Ẩn tên tôi" | Người khác mở trang; C bấm "Hiện tên tôi" | Khi ẩn: không có tên C, hiện "và 1 người khác chọn ẩn tên"; C thấy "Bạn đang giữ Kim cương (tên đang ẩn)". Hiện lại → có tên C, đánh dấu "(bạn)" với C | BR-037 |
| AC-138 | FR-051 | Tháng đã chốt | Tháng 11 đã chốt: D Kim cương, G Vàng | Mở Vinh danh tháng ngày 01/12 | Khối "Kim cương tháng 11 · Đã chốt" có D, không có G; khối tháng 12 "Tạm tính" | BR-037 |

### 5.2 Overall Acceptance — Nghiệm thu tổng thể
- **Người nghiệm thu:** Nguyễn Minh Thuận (người yêu cầu, HR, Technical Supporter); BOD nghiệm thu cuối.
- **Điều kiện cho dùng thử (13/11):** mọi AC của FR-001 → FR-020 đạt trên ≥ 1 iPhone + ≥ 1 Android tại văn phòng; IP văn phòng đã cấu hình (Q-17); Supporter rà Passkey, IP, công thức điểm.
- **Điều kiện cho cả công ty dùng (16/11):** thêm mọi AC của FR-021 → FR-029; nội quy (REQ-36) và điều khoản dữ liệu đã ban hành; không còn lỗi mức Cao.
- **Điều kiện phát hành chính thức (18/11):** 100% AC của FR P0 trong hạn đạt; UAT với từng vai trò; lệch giờ công so với máy cũ ≤ 1%; lần chấm hợp lệ bị từ chối oan ≤ 2%.
- **Đo mục tiêu:** BO-01, BO-03 sau 1 tháng; BO-02 ở kỳ chốt công tháng 12; BO-04 sau 3 tháng; BO-05 2 tháng sau khi mở đổi quà; BO-06 hằng tháng.

## PHẦN 6. ASSUMPTIONS & CONSTRAINTS

### 6.1 Assumptions — Giả định
| ID | Giả định | Ở mục | Ảnh hưởng nếu sai |
|---|---|---|---|
| A-02 | Chỉ tiêu BO-01, 02, 03, 05 là đề xuất | 1.3 | Phải đặt lại chỉ tiêu |
| A-05 | QR đổi mỗi 30 giây, chấp nhận mã 30 giây trước | FR-044 | Chỉnh khi làm kiosk |
| A-31 | Cách hợp tác, nghiệm thu theo mặc định chuẩn | 5.2 | Đổi quy trình nghiệm thu |
| A-33 | Năng lực ~6 phiên vibecode/ngày | 6.6 | Phải cắt thêm phạm vi |
| A-35 | Telegram chỉ gửi người tự liên kết, nội dung tối thiểu | BR-028 | Phải xin đồng ý rộng hơn |
| A-36 | Nhắc quên chấm ra lúc 19:30 | FR-046 | Đổi giờ nhắc |
| A-37 | Dưới 240 phút = 0 công; ngày nửa phép giữ chuỗi, không hộp, không dư công | BR-008, BR-010, BR-012, BR-013 | Sửa công thức công nửa ngày |
| A-38 | Giữ máy chấm công cũ làm dự phòng thêm 2 tuần | 4.3 | Không có dự phòng khi app lỗi |
| A-39 | Giá trị giới hạn cứng do BA đề xuất | BR-016 | Chỉnh giới hạn trong code |
| A-40 | Challenge hết hạn sau 60 giây | BR-004 | Người thao tác chậm bị báo lỗi |
| A-41 | Chấm ra nhiều lần lấy lần cuối, điểm tính lại bằng giao dịch điều chỉnh | BR-006, UC-004 | Đổi cách tính giờ ra |
| A-42 | Chấm ngày không làm việc: ghi nhận, không công, không điểm | BR-009 | Phải có quy tắc công ngày nghỉ |
| A-43 | Ngoại lệ thiết bị tối đa 14 ngày, gia hạn được | BR-018 | Ngoại lệ kéo dài làm yếu chống gian lận |
| A-44 | Lần đăng nhập đầu tự tạo hồ sơ vai trò Nhân viên cho mọi tài khoản Fado SSO; Admin đánh dấu "Không chấm công" khi cần | FR-001, UC-001 | Người không phải nhân viên lọt vào bảng công — Q-24 |
| A-45 | Từ chối camera: nhận lần chấm, gắn cờ "Thiếu selfie", không quay hộp | BR-020, UC-003 | Phải chặn cứng hoặc nới lỏng |
| A-46 | Bù công trong 3 ngày làm việc, giờ trong 07:30–20:00 | BR-022 | Đổi hạn tạo đơn |
| A-47 | Cao điểm 100 người chấm trong 15 phút | NFR-001 | Cần thử tải |
| A-48 | Sao lưu hằng ngày, giữ 30 ngày | NFR-005, 4.3 | Đổi cấu hình sao lưu |
| A-49 | Sẵn sàng ≥ 99% giờ làm việc | NFR-003 | Đổi mục tiêu vận hành |
| A-50 | Tin Telegram đến trong ≤ 1 phút | AC-100 | Không ảnh hưởng chấm công |
| A-51 | Đơn duyệt sau khi chốt tháng không chốt lại hạng; HR điều chỉnh tay nếu cần | BR-015, UC-006 | Phải có chức năng chốt lại |
| A-52 | Dữ liệu chấm công, đơn, điểm, nhật ký lưu tối thiểu 2 năm | 4.3 | Đổi thời hạn lưu |
| A-53 | Ngày bù do sự cố giữ điểm treo đã mở | BR-011 | Nhân viên mất điểm vì lỗi hệ thống |
| A-56 | Trang Vinh danh tháng mặc định hiện tên người đạt Kim cương; mỗi người tự ẩn tên mình được (thay vì phải tự bật mới hiện) | BR-037, FR-051 | Đổi sang mặc định ẩn — trang có thể trống |
| A-59 | Dữ liệu demo (seed 18/11): họ tên viết theo thứ tự Việt Nam (họ trước — app gọi theo chữ cuối): Triệu Giàu, Nguyễn Thy, Võ Phú, Lê Tài, Nguyễn Tiến, Nguyễn Admin; "Trần Khánh Liêm" (liemtk) suy từ email; Lê Minh Triết, Phan Huỳnh Toàn Đức, Lan Nhi cùng phân công với Nguyễn Minh Thuận (Woka › Phòng Công Nghệ › AI Automation, quản lý Lâm Hiếu Nghĩa); Thy, Phú, Tài, Tiến ở bộ phận "Phát triển sản phẩm" (quản lý Nguyễn Minh Trí); Phạm Văn Đạt có quản lý là Giàu Triệu; Trà Phương Nam thêm phân công IT Support bán thời gian ở Proship; Nguyễn Minh Trí thêm phân công Thành viên Ban Giám đốc Fado Group; mã NV ngoài FD.488 là mã giả | FR-057, seed | HR sửa lại ở SCR-024 |
| A-60 | Bản demo cho phép đăng nhập email + mật khẩu; khi dùng chính thức tắt hẳn (chỉ Fado SSO), tài khoản cùng email được gắn SSO ở lần đăng nhập đầu | FR-054, ADR-018 | Nếu email trên Fado SSO khác email công ty → tạo trùng tài khoản, HR gộp tay |

Các giả định của PROPOSAL đã chốt ở v0.9 (A-01, A-03, A-04, A-06 → A-12…A-30, A-32, A-34) được dùng như quy tắc đã thống nhất trong BRD.

### 6.2 Constraints — Ràng buộc
| ID | Loại | Ràng buộc |
|---|---|---|
| C-01 | Kỹ thuật | Next.js + Prisma + PostgreSQL + Fado SSO, deploy Coolify; ảnh trên storage nội bộ (S3-compatible); không thêm công nghệ ngoài stack chuẩn |
| C-02 | Thời gian | Hạn 16:50 T4 18/11/2026; dùng thử 13/11; cả công ty dùng 16/11; FR-018 phải chạy đúng 01/12/2026 |
| C-03 | Kỹ thuật | Tên miền `attendance.fadoai.com` cố định (Passkey gắn tên miền) |
| C-04 | Pháp lý | Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025 (ảnh, vị trí, Telegram); Bộ luật Lao động 2019: điểm dư công không thay tiền làm thêm giờ (HR đã xác nhận) |
| C-05 | Hạ tầng | IT: VPN công ty không đi ra Internet bằng IP văn phòng hoặc IP đó vào danh sách chặn (trước 13/11); chặn proxy/exit node và tách Wi-Fi: hoãn, chấp nhận rủi ro (REQ-37) |
| C-06 | Nguồn lực | Một người thực hiện (người yêu cầu) |
| C-07 | Ngân sách | Chi phí quà ~4–5 triệu đ/tháng, cấu hình được; giới hạn cứng BR-016 |
| C-08 | Nghiệp vụ | Chấm công chỉ qua web app; Telegram chỉ là kênh thông báo |

### 6.3 Dependencies — Phụ thuộc
| Phụ thuộc vào | Nội dung | Cần trước | Đầu mối |
|---|---|---|---|
| IT văn phòng | IP public tĩnh IPv4/IPv6, IP đi ra của VPN (Q-17) | Dùng thử 13/11 | IT |
| Fado SSO | Client đăng nhập cho attendance.fadoai.com | Phase 0 (11/11) | Technical Supporter |
| DNS + Coolify | Tên miền trỏ về Coolify, HTTPS | Phase 0 | Technical Supporter |
| Storage nội bộ | Bucket ảnh selfie, chính sách xóa | Phase 2 (15/11) | Technical Supporter |
| Telegram | Bot token; truy cập api.telegram.org từ server (Q-19) | Phase 2+ | Technical Supporter, IT |
| HR | Nội quy chấm công, điều khoản dữ liệu | 15/11 | HR |
| Người duyệt thay (Q-22) | Để duyệt thiết bị/đơn của Admin kiêm HR | 13/11 | Người yêu cầu |
| Quầy Solace | Người đứng quầy, giờ mở, xác nhận danh mục (Q-03) | Phase 4 (17/11) | Người yêu cầu |

### 6.4 Risks — Rủi ro & hướng xử lý
| ID | Rủi ro | Mức độ | Nguyên nhân | Hướng xử lý |
|---|---|---|---|---|
| R-01 | Passkey chạy khác nhau giữa iPhone và Android | Cao | Khác biệt nền tảng | Làm đầu tiên sáng 12/11, mốc kiểm tra 12:00; ngoại lệ thiết bị (BR-018) |
| R-02 | Server không thấy đúng IP thật | Cao | Reverse proxy, IPv6 | Deploy khung ngay Phase 0, trang "IP của tôi"; chỉ tin header của proxy |
| R-03 | Không kịp hạn | Cao | 42–59 phiên so với ~42 phiên năng lực | Đường cắt: Phase 4 → Telegram → selfie |
| R-04 | Một người kiêm nhiều vai trò, thiếu người duyệt thay | Trung bình | Nhân sự | Q-22; nhờ thêm người rà Passkey/IP trước 16/11 |
| R-05 | Gian lận qua trạm trung chuyển mạng ở văn phòng (L-02) | Trung bình | IT hoãn chặn proxy (Q-21) | Selfie, nội quy, phát hiện bất thường sau hạn |
| R-06 | Safari xóa khóa thiết bị | Trung bình | Trang web không cài, không dùng 7 ngày | Bắt buộc cài app lên màn hình chính trên iPhone |
| R-07 | Telegram bị chặn lại | Thấp | Quy định | Thông báo trong app vẫn đủ; dự phòng Web Push |
| R-08 | Chi phí quà vượt ngân sách | Thấp | Cấu hình sai | Giới hạn cứng BR-016, cảnh báo BR-030 |
| R-09 | Sai lệch công so với máy cũ trong tuần chuyển đổi | Trung bình | Lỗi tính công | Chạy song song tới 18/11, so lệch ≤ 1% |

### 6.5 Feasibility — Đánh giá khả thi
**Gate pháp lý:** Đạt — chấm công nhân viên có thông báo và đồng ý là hợp pháp; ảnh selfie và liên kết Telegram có điều khoản đồng ý, giới hạn người xem và thời hạn lưu; dữ liệu sinh trắc không rời máy; điểm dư công không thay tiền làm thêm giờ.

| Khía cạnh | Phía tổ chức thụ hưởng | Phía dự án | Đánh giá |
|---|---|---|---|
| Kinh tế | HR bớt tổng hợp tay [Chưa xác nhận số giờ]; tăng đúng giờ; chi phí quà mô phỏng ~4,1 triệu đ/tháng | 42–59 phiên trong hạn, ~65–95 phiên toàn bộ; thu hồi vốn [Chưa xác nhận — cần đơn giá] | Có điều kiện — cần số liệu hiện trạng (Q-04) |
| Vận hành | Nhân viên cần điện thoại có vân tay/FaceID, dùng Wi-Fi công ty; HR thêm việc duyệt, xử lý cờ | Hạ tầng chuẩn công ty; proxy phải chuyển IP thật | Có điều kiện — Q-17, Q-22 |
| Kỹ thuật | Không tích hợp hệ thống ngoài bắt buộc (Telegram là mở rộng) | 75% vibecode; Supporter rà Passkey, IP, công thức điểm, giữ điểm khi đổi quà | Đạt (với Supporter rà mức B) |
| Kế hoạch | Hạn 1 tuần; dùng thử 13/11 | 6 phase theo ngày, có đường cắt | Có điều kiện — làm gần toàn thời gian |
| Chính trị – xã hội | Luật điểm minh bạch, công bằng; trần dư công tránh làm quá sức | Dữ liệu cá nhân có đồng ý; chống tự duyệt + nhật ký | Có điều kiện — HR ban hành nội quy, điều khoản |
| **Kết luận** | | | **Triển khai được** — điều kiện: Q-17, Q-22 trước 13/11; Supporter rà các hạng mục mức B; bám đường cắt |

### 6.6 Estimation — Ước lượng sơ bộ & khả năng làm được
| Phase | Hạng mục (FR) | Phiên (gồm thử ~30%) | Mức | Vibecode |
|---|---|---|---|---|
| 0 | FR-001 → FR-004 Khởi tạo, SSO, vai trò, PWA, nhật ký | 4–6 | A/B | ~90% |
| 1 | FR-005 → FR-007 Passkey, duyệt, ngoại lệ thiết bị | 3–4 | B | 75% |
| 1 | FR-008, FR-009 Chấm vào/ra | 1–2 | B | 75% |
| 1 | FR-010 Kiểm IP | 1–2 | B | 75% |
| 1 | FR-011 Tính công | 2 | B | 75% |
| 1 | FR-012 Lịch | 1 | A | 95% |
| 1 | FR-013 Lời chúc | 1 | A | 95% |
| 1 | FR-015 Dư công | 1–2 | B | 75% |
| 1 | FR-014 Hộp điểm | 1–2 | B | 75% |
| 1 | FR-016 Chuỗi | 2 | B | 75% |
| 1 | FR-017, FR-018 Hạng tháng | 1–2 | B | 75% |
| 1 | FR-019, FR-020 Ví, quy tắc + giới hạn cứng | 1 | B | 75% |
| 1 | Thử trên máy thật, sửa, deploy | 5–6 | | |
| **1** | **Tổng Phase 1** | **20–27** | | **65%** (77,2% − 5 hạn gấp − 5 câu hỏi mở) |
| 2 | FR-021 → FR-029 (trừ FR-027 đã bỏ) Khóa thiết bị, selfie, nội quy, bù công, duyệt, sự cố | 9–12 | A/B | ~80% |
| 2+ | FR-030 → FR-032 Telegram | 3–5 | A/B | ~85% |
| 3 | FR-033 → FR-037 Đơn từ, bảng công, Excel | 7–10 | A/B | ~85% |
| 3+ | FR-038 Telegram cho HR | 1–2 | A | 95% |
| 4 | FR-039 → FR-041 Đổi quà | 6–8 | A/B | ~85% |
| 5 | Ổn định & phát hành | 2–4 | | |
| **Trong hạn (cam kết: 0, 1, 2, 3, 5)** | | **42–59** | | |
| Sau hạn | FR-042 → FR-050 | 13–20 | A/B | ~85% |
| **Toàn bộ phạm vi** | | **~65–95** | | **75%** (🟢 Xanh) |

**Mức tự tin:** Trung bình cho Phase 0–1; Thấp cho cả tuần.

> ⚠️ Đây là ước tính sơ bộ của AI để tham khảo. Con số thực tế có thể thay đổi sau khi Technical Supporter đánh giá.

- **Phần vibecode làm được:** toàn bộ FR; mức A gần như trực tiếp, mức B cần rà.
- **Phần cần Technical Supporter:** Passkey + khóa thiết bị (FR-005 → FR-009, FR-021), lấy IP thật (FR-010), công thức điểm và giới hạn cứng (FR-014 → FR-020), giữ điểm khi đổi quà (FR-040). Đội phát triển: không có.
- **Cách nâng khả năng:** dùng thư viện WebAuthn có sẵn (SimpleWebAuthn) (+2–3%); trả lời Q-03, Q-06 sớm (+5%).

## PHẦN 7. APPENDIX / GLOSSARY

### 7.1 Glossary — Thuật ngữ nghiệp vụ
| Thuật ngữ | Định nghĩa trong dự án này |
|---|---|
| Passkey | Khóa đăng nhập lưu trong điện thoại, mở bằng vân tay/FaceID; máy ký lên mã thử thách của server, dữ liệu sinh trắc không rời máy |
| Challenge | Mã thử thách dùng một lần do server cấp cho mỗi lần chấm |
| Khóa thiết bị bổ sung | Khóa riêng do trình duyệt trên điện thoại tạo, không xuất ra được, không đồng bộ sang máy khác |
| Ngoại lệ thiết bị | Cho phép tạm một người chấm bằng phiên SSO + IP văn phòng khi máy không chạy được Passkey |
| IP văn phòng | Địa chỉ IP public của Wi-Fi công ty (IPv4/IPv6) do Admin khai báo |
| Phút làm thực | Số phút làm trong khung 07:30–20:00, trừ 12:00–13:00 |
| Đúng giờ | Ngày chấm vào ≤ 09:00, đủ 480 phút, vào/ra hợp lệ |
| Đủ công | Phút làm thực ≥ 480 |
| Nửa ngày | 240–479 phút làm thực = 0,5 công |
| Hộp điểm | Điểm ngẫu nhiên mở khi chấm vào đúng giờ |
| Điểm treo | Điểm hộp chưa cộng vào ví, chờ ngày đó đủ công |
| Dư công | Số phút làm thực vượt 480 |
| Chuỗi đúng giờ | Số ngày làm việc Đúng giờ liên tiếp (🔥) |
| Mốc chuỗi | Các mức 5/10/15/20 ngày có thưởng |
| Hạng chuyên cần | 💎 Kim cương / 🥇 Vàng / 🥈 Bạc theo tỉ lệ ngày Đúng giờ trong tháng |
| Giới hạn cứng | Mức trần trong code mà cấu hình điểm không vượt được |
| Bù công | Đơn xin ghi lại giờ vào/ra khi quên chấm hoặc chấm lỗi |
| Chấm hộ | Người khác chấm thay — **không được phép** (gian lận, BR-021). Chức năng HR chấm hộ đã bỏ 16/11/2026 |
| Sự cố | Khoảng thời gian hệ thống/mạng lỗi do HR khai báo |
| Vai trò | Nhóm quyền trong hệ thống: Nhân viên (User), HR, BOD, Admin hệ thống, Quản lý Solace (Admin gán; nhiều người cùng vai trò) |
| Chức vụ | Chức danh trong công ty (BOD, Quản lý, Trưởng nhóm, Nhân viên…) do HR gán; không cấp quyền |
| Manager (quản lý trực tiếp) | Người HR chọn làm người duyệt đơn của một nhân viên; ai có ít nhất một người báo cáo thì thấy màn hình Đơn chờ duyệt. Không phải vai trò |
| Onboarding | HR cập nhật công ty, phòng ban, vị trí, manager cho người mới rồi bấm Hoàn tất — sau đó mới đăng ký thiết bị chấm công |
| Kỳ công | Từ ngày 28 tháng trước đến hết ngày 27 tháng này; chốt công ngày 27 |
| Solace | Quầy đồ uống, đồ ăn nhỏ trong Fado |

### 7.2 Abbreviations — Từ viết tắt
| Viết tắt | Đầy đủ |
|---|---|
| PWA | Progressive Web App — web cài được lên màn hình chính |
| SSO | Single Sign-On — Fado SSO |
| HR | Bộ phận nhân sự |
| BOD | Ban giám đốc |
| NV | Nhân viên |
| BC · SC | Bù công · Sự cố (CH — chấm hộ — bỏ 16/11/2026) |
| P · P½ · CT · L · V · M | Phép · Phép nửa ngày · Công tác · Lễ · Vắng · Đi muộn |
| VPN | Mạng riêng ảo |

### 7.3 Open Questions — Câu hỏi còn mở
| ID | Câu hỏi | Liên quan | Ai trả lời | Ảnh hưởng nếu chưa rõ | Chặn Phase 1? |
|---|---|---|---|---|---|
| Q-17 | IP public tĩnh văn phòng (IPv4, IPv6?); VPN công ty có đi ra bằng IP văn phòng không? | FR-010, BR-005 | IT | Không cấu hình được danh sách IP | Có (dùng thử 13/11) |
| Q-22 | Ai duyệt thay cho Admin kiêm HR duy nhất (thiết bị, đơn, điều chỉnh của chính bạn)? Đề xuất: một thành viên BOD hoặc HR khác; chưa có thì chỉ "duyệt khẩn" gắn cờ đỏ, ghi nhật ký, báo BOD | BR-001, FR-006, FR-026 | Người yêu cầu | Thiết bị của chính người yêu cầu không duyệt được | Có (13/11) |
| Q-24 | Mọi tài khoản Fado SSO đăng nhập đều là nhân viên chấm công, hay chỉ danh sách HR nhập trước? | FR-001, FR-036, A-44 | Người yêu cầu | Bảng công có người không cần chấm | Không |
| Q-25 | Mã nhân viên lấy từ đâu (Fado SSO có sẵn hay HR nhập)? | FR-002, FR-037 | Người yêu cầu, Technical Supporter | Cột Mã NV trong Excel để trống | Không |
| Q-19 | Từ Wi-Fi văn phòng và từ server Coolify có truy cập được Telegram / api.telegram.org? | FR-030 → FR-032, FR-038 | IT, Supporter | Phần Telegram không chạy | Không |
| Q-23 | Bảng công tháng 11: ghép thủ công máy cũ + app, hay cần chức năng nhập dữ liệu máy cũ? Đề xuất: ghép thủ công | FR-037 | Người yêu cầu, HR | Bảng công tháng 11 thiếu ngày | Không |
| Q-03 | Ai đứng quầy Solace xác nhận đổi quà, quầy mở giờ nào? | FR-040 | Người yêu cầu | Không chạy được Phase 4 | Không (chặn 17/11) |
| Q-04 | Máy chấm công cũ lỗi bao nhiêu lần/tháng, HR sửa tay mất bao nhiêu giờ, tỉ lệ đi muộn hiện nay? | BO-01 → BO-04 | HR | Không đo được hiệu quả | Không |
| Q-06 | Số ngày phép năm, các loại phép | FR-049 | HR | Số dư phép sau hạn | Không |
| Q-13 | Có cần bảng xếp hạng không? | FR-016, FR-017 | Người yêu cầu | — | Không |
| Q-20 | Thành tích nào được vinh danh trên nhóm, ai duyệt nội dung câu chúc? | FR-047, FR-013 | Người yêu cầu, HR | — | Không |
| Q-21 | (Hoãn) IT chặn proxy/exit node, tách Wi-Fi nhân viên | C-05, R-05 | IT | Rủi ro L-02 vẫn còn | Không |
| Q-26 | Ngày chuyển sang dùng chính thức (tắt mật khẩu, chỉ Fado SSO) và cấp client Fado SSO cho attendance.fadoai.com | FR-054, O-05 | Người yêu cầu, IT | Bản demo vẫn dùng mật khẩu | Không |

### 7.4 Traceability Matrix — Ma trận truy vết
| REQ | FR | UC | BO | BR | AC | NFR |
|---|---|---|---|---|---|---|
| REQ-01 | FR-001, FR-002 | UC-001 | BO-01 | BR-001, BR-032 | AC-001, AC-002, AC-003, AC-004 | NFR-004 |
| REQ-02 | FR-002, FR-006, FR-026 | UC-001, UC-002, UC-010, UC-015, UC-016 | BO-01, BO-02, BO-03 | BR-001, BR-002, BR-022, BR-025, BR-026, BR-027, BR-032 | AC-003, AC-004, AC-011, AC-012, AC-013, AC-086, AC-087, AC-088, AC-089 | NFR-002 |
| REQ-03 | FR-003 | UC-001 | BO-01 | — | AC-005, AC-006 | NFR-007 |
| REQ-04 | FR-005, FR-006, FR-007 | UC-002 | BO-01, BO-03 | BR-001, BR-002, BR-018 | AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015 | NFR-002, NFR-007 |
| REQ-05 | FR-008, FR-009 | UC-003, UC-004 | BO-01, BO-03 | BR-003, BR-004, BR-005, BR-006, BR-007, BR-009, BR-019 | AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022 | NFR-001, NFR-005, NFR-006 |
| REQ-06 | FR-010 | UC-003, UC-004, UC-008 | BO-03 | BR-005 | AC-023, AC-024, AC-025, AC-026 | NFR-002 |
| REQ-07 | FR-044 | UC-021 | BO-03 | — | AC-123 | — |
| REQ-08 | FR-024, FR-022, FR-023 | UC-002, UC-003, UC-013 | BO-03 | BR-020, BR-021, BR-032 | AC-076, AC-077, AC-078, AC-079, AC-080, AC-081, AC-082 | NFR-008 |
| REQ-09 | FR-045 | UC-021 | BO-03 | — | AC-124 | — |
| REQ-10 | FR-011 | UC-005 | BO-01 | BR-007, BR-008, BR-009, BR-031 | AC-027, AC-028, AC-029, AC-030, AC-031, AC-032, AC-033, AC-034, AC-035 | — |
| REQ-11 | FR-012 | UC-008 | BO-01 | BR-009 | AC-036, AC-037, AC-038 | — |
| REQ-12 | FR-026, FR-033, FR-049 | UC-010, UC-015, UC-016, UC-024 | BO-02 | BR-001, BR-022, BR-025, BR-026, BR-027 | AC-086, AC-087, AC-088, AC-089, AC-105, AC-106, AC-107, AC-128 | — |
| REQ-13 | FR-025, FR-026 | UC-010, UC-015, UC-016 | BO-01, BO-02 | BR-001, BR-022, BR-025, BR-026, BR-027 | AC-083, AC-084, AC-085, AC-086, AC-087, AC-088, AC-089, AC-130 | — |
| REQ-14 | FR-026, FR-034 | UC-010, UC-015, UC-016 | BO-02 | BR-001, BR-022, BR-025, BR-026, BR-027 | AC-086, AC-087, AC-088, AC-089, AC-108 | — |
| REQ-15 | FR-002, FR-035, FR-036, FR-037 | UC-001, UC-017 | BO-01, BO-02 | BR-001, BR-008, BR-032 | AC-003, AC-004, AC-109, AC-110, AC-111, AC-112 | — |
| REQ-16 | FR-042 | UC-019 | BO-03 | — | AC-121 | — |
| REQ-17 | FR-004 | UC-009 | BO-03 | BR-017 | AC-007, AC-008 | NFR-002 |
| REQ-18 | FR-013 | UC-003, UC-004, UC-008 | BO-05 | — | AC-039, AC-040, AC-041 | NFR-006 |
| REQ-19 | FR-014 | UC-003 | BO-04, BO-05 | BR-010, BR-011 | AC-042, AC-043, AC-044, AC-045, AC-046, AC-047 | — |
| REQ-20 | FR-015 | UC-004 | BO-05 | BR-012 | AC-048, AC-049, AC-050, AC-051, AC-052, AC-053 | — |
| REQ-21 | FR-016 | UC-005, UC-007 | BO-04 | BR-013, BR-014 | AC-054, AC-055, AC-056, AC-057, AC-058, AC-059, AC-060, AC-139, AC-140 | — |
| REQ-22 | FR-017, FR-018 | UC-005, UC-006, UC-007 | BO-04 | BR-015 | AC-061, AC-062, AC-063, AC-064, AC-065, AC-066, AC-141, AC-142 | — |
| REQ-23 | FR-019, FR-050 | UC-007, UC-024 | BO-05, BO-06 | BR-017, BR-032 | AC-067, AC-068, AC-129 | NFR-005 |
| REQ-24 | FR-020, FR-043 | UC-008, UC-020 | BO-06 | BR-016, BR-030 | AC-069, AC-070, AC-071, AC-072, AC-122 | — |
| REQ-25 | FR-039 | UC-018 | BO-06 | BR-029 | AC-114 | — |
| REQ-26 | FR-040 | UC-018 | BO-05 | BR-029 | AC-115, AC-116, AC-117, AC-118, AC-119 | NFR-005 |
| REQ-27 | FR-041 | UC-018 | BO-06 | BR-030 | AC-120 | — |
| REQ-28 | ~~FR-027~~ (bỏ 16/11/2026) | ~~UC-011~~ | BO-01 | ~~BR-023~~ | ~~AC-090 → AC-093~~ | — |
| REQ-29 | FR-030 | UC-014 | BO-05 | BR-028 | AC-097, AC-098, AC-099 | NFR-008 |
| REQ-30 | FR-031 | UC-014 | BO-03, BO-05 | BR-028 | AC-100, AC-101, AC-102, AC-103 | — |
| REQ-31 | FR-032 | UC-014 | BO-05 | BR-028 | AC-104 | — |
| REQ-32 | FR-046 | UC-022 | BO-01 | BR-028 | AC-125 | — |
| REQ-33 | FR-038 | UC-014 | BO-02 | BR-028 | AC-113 | — |
| REQ-34 | FR-047 | UC-022 | BO-05 | BR-028 | AC-126 | — |
| REQ-35 | FR-021 | UC-002 | BO-03 | BR-019 | AC-073, AC-074, AC-075 | NFR-002, NFR-007 |
| REQ-36 | FR-024 | UC-002 | BO-03 | BR-021 | AC-081, AC-082 | NFR-008 |
| REQ-37 | FR-010 | UC-003, UC-004, UC-008 | BO-03 | BR-005 | AC-023, AC-024, AC-025, AC-026 | NFR-002 |
| REQ-38 | FR-048, FR-026, FR-002 | UC-023 | BO-02 | BR-001, BR-034, BR-035, BR-036 | AC-127, AC-131 → AC-134 | — |
| REQ-39 | FR-028, FR-029 | UC-012 | BO-01 | BR-024 | AC-094, AC-095, AC-096 | NFR-003 |
| REQ-40 | FR-054, FR-055 | UC-001 | BO-02 | BR-039, BR-001 | AC-152, AC-153, AC-161, AC-162 | NFR-005 |
| REQ-41 | FR-056, FR-002, FR-055 | UC-001 | BO-02 | BR-001, BR-032 | AC-156, AC-157, AC-158, AC-159 | — |
| REQ-42 | FR-057, FR-048 | UC-023 | BO-02 | BR-034, BR-035 | AC-160, AC-127, AC-131, AC-132 | — |
| REQ-43 | FR-020 | UC-008 | BO-05, BO-06 | BR-016 | AC-154, AC-155, AC-157 | — |

> Ảnh chụp tại BRD v1.1 (Baseline); bản đang dùng ở `docs/TRACEABILITY.md`.

### 7.5 References — Tài liệu tham chiếu
- `docs/PROPOSAL.md` v1.0 Verified — đặc biệt Phụ lục A (quy tắc tính công & kinh tế điểm, A.1 → A.14), Phụ lục B (bảng giá điểm Solace), §1.7 (đánh giá Telegram), §1.8 (chống chấm từ xa).
- `docs/PROJECT_CHARTER.md` v1.0 (Approved).
- `docs/TRACEABILITY.md`.

### 7.6 Revision History — Lịch sử phiên bản
| Version | Ngày | Người sửa | Thay đổi |
|---|---|---|---|
| 0.1 | 2026-11-12 | generate-docs | Bản Draft đầu tiên, sinh từ PROPOSAL v1.0 |
| 1.0 | 2026-11-12 | Nguyễn Minh Thuận | **Baseline** — phê duyệt bởi Nguyễn Minh Thuận (Product Owner, Technical Supporter, đại diện BOD theo ủy quyền). Từ đây BRD chỉ đọc; thay đổi đi qua PROPOSAL phiên bản mới |
| 1.1 | 2026-11-16 | Nguyễn Minh Thuận (PO) | **Bỏ chức năng HR chấm hộ** (REQ-28 — PROPOSAL v1.1): UC-011, FR-027, BR-023, AC-090 → AC-093 → Bỏ (giữ ID, gạch ngang); bỏ cờ "Không có máy phù hợp" (FR-002); bỏ hậu tố CH và cột "số lần chấm hộ". Nhân viên tự chấm; quên / hỏng máy → đơn bù công (FR-025, BR-022), thêm AC-130. Sửa BR-001, BR-003, BR-005, BR-012, BR-013, BR-019 cho khớp. Các thay đổi khác ghi "Baseline — cập nhật ở lần sửa BRD sau" trong TRACEABILITY §3 chưa gộp vào bản này |
| 1.2 | 2026-11-16 | Nguyễn Minh Thuận (PO) | **Quản lý trực tiếp duyệt đơn, HR onboarding (bản gọn)** (REQ-38 đưa vào trong hạn): FR-048, UC-023 → P0 trong hạn (phòng ban, quản lý xem công: sau hạn); FR-026 → quản lý trực tiếp duyệt, HR không duyệt; BR-034 mới (người duyệt đơn); AC-127 sửa, thêm AC-131, AC-132; FR-039 danh mục quà → HR quản lý; FR-002 mã NV, "Không chấm công" → HR (FR-048). Phân biệt vai trò (quyền) và chức vụ (chức danh) ở 2.1.1, 7.1. Sửa 1.4, 1.5, 1.8, 2.3.4 → 2.3.6, BR-001, BR-032 không đổi |
| 1.3 | 2026-11-16 | Nguyễn Minh Thuận (PO) | **Vai trò, onboarding, chốt công** (PO 16/11): vai trò Nhân viên (User), HR, BOD, Admin, Quản lý Solace — nhiều người cùng vai trò, quyền cố định theo vai trò; BOD ⇒ không chấm công, xem bảng công + báo cáo quà; Quản lý Solace thay "Quầy Solace" và quản lý danh mục món (FR-039 HR → Quản lý Solace); Manager không phải vai trò. FR-048 mở rộng: công ty, phòng ban (trưởng phòng gợi ý manager), vị trí, "Hoàn tất onboarding" trước khi đăng ký thiết bị (BR-035 mới). Kỳ công 28 → 27, khoá kỳ đã chốt (BR-036 mới) cho FR-035 → FR-037 và đơn / sự cố; phần thưởng giữ tháng dương lịch. AC-132 sửa, thêm AC-133, AC-134 |
| 1.4 | 2026-11-16 | Nguyễn Minh Thuận (PO) | **Đơn đã duyệt thì không chấm công** (PO 16/11): công tác (BR-026 sửa) và WFH (BR-033 — đưa chính thức vào BRD) đã duyệt ghi đủ giờ làm theo quy định (08:30–17:30), giữ chuỗi; nghỉ phép cả ngày đã duyệt cũng không chấm. Bỏ việc chấm ngoài Wi-Fi văn phòng cho buổi WFH. Ký hiệu mới WFH, WFH½ |
| 1.5 | 2026-11-17 | Nguyễn Minh Thuận (PO) | **Vinh danh tháng không xếp hạng** (đề thi: "không so sánh hơn thua, hàng tháng tự vinh danh người chuyên cần nhất"): FR-051, BR-037, AC-135 → AC-138; UC-007 thêm FR-051. Phần vinh danh trong app của REQ-34 (vinh danh trên nhóm Telegram vẫn ở FR-047, sau hạn) |
| 1.6 | 2026-11-17 | Nguyễn Minh Thuận (PO) | **Giảm độ khó chuyên cần, chuỗi cộng từng ngày** (thay đổi mức Vừa — PROPOSAL §3.3; quy tắc điểm v2 hiệu lực 18/11/2026): BR-015 chỉ xét % đúng giờ 💎 ≥ 90% · 🥇 ≥ 80% · 🥈 ≥ 70%, bỏ "không vắng" và giới hạn bù công, ngày sự cố không tính (sửa lỗi lệch PROPOSAL A.14); BR-013, BR-014 chuỗi bắt đầu từ ngày 3, mỗi ngày +10, thưởng mốc 5/10/15/20 = 50/100/150/200, không áp dụng ngược; FR-016 thêm 🔥 sau tên ở trang Tôi. Sửa AC-054, AC-059, AC-062, AC-066, AC-135; thêm AC-139 → AC-142 |
| 1.7 | 2026-11-18 | Nguyễn Minh Thuận (PO) | **Quy tắc chấm công v3** (PO 18/11 — đối chiếu tài liệu FADO AssetFlow; hiệu lực 19/11/2026, ngày trước giữ cách tính cũ): công theo buổi sáng / chiều mỗi buổi 0,5 (BR-008), đi muộn / về sớm chỉ đánh dấu số phút, **bỏ hạn vào muộn 10:15**; phút làm tính từ 08:30; khung chấm 05:00–24:00, ngoài khung "Ngoài thời gian làm việc" (BR-007); một lần vào / một lần ra, HR / Admin gỡ lần chấm nhầm (BR-006, FR-053); đơn làm ngày nghỉ — tính công / tăng ca (FR-052, BR-038 mới); ❄️ đóng băng chuỗi 1 lần/tháng (BR-013); miễn chấm công do HR bật cho từng người, không tính điểm (FR-002, FR-048, ADR-016 sửa). Sửa FR-009, FR-011, BR-009, BR-022; thêm AC-143 → AC-151 |
| 1.8 | 2026-11-18 | Nguyễn Minh Thuận (PO) | **Phase demo — đăng nhập, RBAC, nhiều công ty** (PO 18/11, chuẩn bị PWA + deploy): FR-054 đăng nhập email + mật khẩu tạm + access token 12 giờ không refresh token, Fado SSO chuyển Phase chính thức (nút SSO báo "mở ở bản chính thức"); FR-055 tài khoản (HR / Admin tạo; Admin khoá, đặt lại mật khẩu); FR-056 RBAC user → role → permission lưu trong hệ thống, Admin chỉnh quyền, tạo vai trò; FR-057 công ty mẹ / con (Fado Group → Micafi, Woka, Proship), một nhân viên nhiều phân công; vai trò Quản lý Solace đổi lại thành Nhân viên Solace (SOLACE_STAFF); Admin chỉ Wi-Fi văn phòng, người dùng, vai trò — lịch, nội quy, lời chúc, cấu hình điểm, ngân sách chuyển HR; BOD tự miễn chấm công; FR-020 HR cấu hình hộp quà random +5 → +100 (trúng số hiếm) — quy tắc v3 từ 19/11; BR-016, BR-034, BR-035 sửa; BR-039; AC-152 → AC-162; REQ-40 → REQ-43; A-59, A-60; Q-26. Onboarding tự phục vụ: Phase sau |
