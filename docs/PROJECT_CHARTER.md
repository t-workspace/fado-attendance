---
title: PROJECT CHARTER — Fado Attendance (Ứng dụng chấm công vui vẻ)
version: 1.1
status: Approved
source_proposal: "PROPOSAL.md v1.0 — Verified 2026-11-12 bởi Nguyễn Minh Thuận (Technical Supporter)"
created: 2026-11-12
updated: 2026-11-16
standard: FDVC-S03
---

# PROJECT CHARTER — Fado Attendance

> Trưởng dự án: Nguyễn Minh Thuận | Sponsor: BOD (hiện ủy quyền quyết định cho Nguyễn Minh Thuận) | Trạng thái: Approved (2026-11-12)

## 1. Vấn đề, hậu quả và cơ hội khắc phục của tổ chức thụ hưởng
- **Tổ chức thụ hưởng:** toàn bộ nhân viên Fado (khoảng 50–100 người), văn phòng 6 tầng, Wi-Fi công ty có IP public tĩnh; HR đang chấm công bằng máy chấm công hay lỗi.

| ID | Vấn đề | Hậu quả (định lượng) | Cơ hội khắc phục |
|---|---|---|---|
| PP-01 | Cần ghi nhận giờ vào/ra chính xác, tự tính công theo giờ linh hoạt; máy chấm công hiện tại hay lỗi | Mất/thiếu dữ liệu công, HR sửa tay — [Chưa xác nhận số lần lỗi, số giờ — Q-04] | Chấm trên điện thoại, tự tính công, có quy trình xử lý sự cố |
| PP-02 | Rủi ro chấm hộ, chấm từ xa | Trả công cho giờ không làm, mất công bằng — [Chưa xác nhận số vụ] | Passkey gắn thiết bị + khóa thiết bị bổ sung + IP văn phòng + selfie + nội quy |
| PP-03 | Chấm công nhàm chán, không có động lực đúng giờ | Tỉ lệ đi muộn [Chưa xác nhận] | Lời chúc, điểm ngẫu nhiên, điểm dư công, chuỗi đúng giờ, hạng tháng, đổi quà Solace |
| PP-04 | Đơn nghỉ phép, bù công, công tác chưa có nơi tạo – duyệt – ghi vào công | Đơn thất lạc, công tháng sai [Chưa xác nhận] | Đơn và duyệt trong app, công tự tính lại |
| PP-05 | Điểm thưởng có thể thành lỗ hổng kinh tế | Chi phí quà vượt kiểm soát | Giới hạn cứng, trần tháng, ngân sách, báo cáo chi phí |

## 2. Mục tiêu của dự án
| ID | Mục tiêu | MOV: hiện tại → mục tiêu | Thời điểm đo | Nguồn số liệu | Giải quyết |
|---|---|---|---|---|---|
| BO-01 | Mọi nhân viên chấm công qua app, bảng công tự tính | [Chưa xác nhận] → 100% dùng; ≤ 3% ngày phải bù công [Giả định A-02] | 1 tháng sau 16/11/2026 | Bảng công, đơn bù công trong app | PP-01 |
| BO-02 | Giảm thời gian HR tổng hợp bảng công | [Chưa xác nhận] → ≤ 1 giờ/tháng [Giả định A-02] | Kỳ chốt công tháng 12/2026 | HR tự ghi nhận | PP-01, PP-04 |
| BO-03 | Mọi lần chấm có bằng chứng; bất thường được xử lý | [Chưa xác nhận] → 100% lần chấm có chữ ký Passkey + IP; 100% cờ xử lý trong 3 ngày làm việc [Giả định A-02] | Hằng tháng | Dữ liệu lần chấm, nhật ký | PP-02 |
| BO-04 | Tăng tỉ lệ đi làm đúng giờ | [Chưa xác nhận] → tăng [Chưa xác nhận] điểm % | 3 tháng sau khi bật điểm thưởng | Bảng công | PP-03 |
| BO-05 | Nhân viên thấy chấm công "vui" | Chưa đo → khảo sát ≥ 4/5; ≥ 70% đổi quà ≥ 1 lần/tháng [Giả định A-02] | 2 tháng sau khi mở đổi quà | Khảo sát, báo cáo đổi quà | PP-03 |
| BO-06 | Chi phí quà trong ngân sách | Chưa có → ≤ 100% ngân sách tháng (mặc định ~4–5 triệu đ, cấu hình được) | Hằng tháng | Báo cáo chi phí (FR-041) | PP-05 |

## 3. Yêu cầu đối với sản phẩm của dự án
| Trong phạm vi (trong hạn 1 tuần) | Ngoài phạm vi (đã xác nhận không cần) |
|---|---|
| REQ-01 → REQ-06, REQ-08, REQ-10 → REQ-15, REQ-17 → REQ-23, REQ-35 → REQ-37, REQ-39: nền tảng, Passkey, chấm công, tính công, 4 tiêu chí vui, ví điểm, đơn từ, sự cố, bảng công (REQ-28 HR chấm hộ bỏ 16/11/2026) | Đối chiếu khuôn mặt 1:1, thử thách liveness |
| Mục tiêu mở rộng: REQ-29 → REQ-31, REQ-33 (Telegram); REQ-25 → REQ-27 (đổi quà Solace) | Tính công Thứ 7, Chủ nhật, ngày lễ |
| REQ-24 (một phần): quy tắc điểm lưu trong database, có giới hạn cứng | App trên cửa hàng ứng dụng; chấm công qua Telegram |
| | Trả thêm tiền khi đổi quà thiếu điểm; dư công cộng dồn bù ngày thiếu |

- **Yêu cầu chức năng chính:** (1) Tài khoản & thiết bị — Fado SSO, vai trò, Passkey, HR duyệt, ngoại lệ thiết bị, khóa thiết bị bổ sung (REQ-01 → 04, 35); (2) Chấm công — chấm vào/ra trên Wi-Fi văn phòng, tính công linh hoạt và nửa ngày, lịch lễ, selfie (REQ-05, 06, 08, 10, 11); (3) Hào hứng — lời chúc, điểm ngẫu nhiên, dư công, chuỗi, hạng tháng, ví điểm (REQ-18 → 23); (4) Đơn từ & bảng công — bù công (kể cả khi quên / hỏng máy — không có chấm hộ), nghỉ phép, công tác, sự cố, bảng công + Excel (REQ-12 → 15, 39); (5) Mở rộng — Telegram, đổi quà Solace. Chi tiết: BRD §2.3.
- **Yêu cầu chất lượng:** biên nhận chấm công ≤ 3 giây với 100 người chấm trong 15 phút cao điểm; chạy trên iOS ≥ 16.4 và Android ≥ 9; mọi thao tác duyệt/sửa có nhật ký không xóa được; dữ liệu cá nhân có đồng ý và thời hạn lưu (BRD Phần 4).
- **Ràng buộc:** stack chuẩn công ty (Next.js, Prisma, PostgreSQL, Fado SSO, Coolify); tên miền cố định `attendance.fadoai.com`; hạn 16:50 18/11/2026; Nghị định 13/2023, Luật Bảo vệ dữ liệu cá nhân 2025, Bộ luật Lao động 2019; một người thực hiện; ngân sách quà ~4–5 triệu đ/tháng (REQ-02 không tự duyệt, REQ-36 nội quy, REQ-37 cấu hình mạng IT).
- **Phase sau (sau hạn):** REQ-07 kiosk QR, REQ-09 GPS, REQ-16 phát hiện bất thường, REQ-24 màn hình cấu hình, REQ-32 nhắc nhở, REQ-34 vinh danh nhóm, REQ-38 phòng ban & quản lý duyệt, số dư phép (REQ-12), hạn dùng điểm (REQ-23).

## 4. Phương pháp giải quyết yêu cầu
- **Giải pháp:** web app PWA nội bộ. Nhân viên đăng ký điện thoại bằng Passkey (HR duyệt), mỗi lần chấm mở khóa vân tay/FaceID và chỉ được nhận khi dùng Wi-Fi văn phòng. Hệ thống tự tính công, chuỗi, hạng, điểm; lớp "hào hứng" xuất hiện ngay lúc chấm. Telegram chỉ làm kênh thông báo.
- **Phương án đã cân nhắc:**

| Yêu cầu | Phương án | Lý do chọn / loại |
|---|---|---|
| Gắn thiết bị (REQ-04, 05) | ✔ Passkey + HR duyệt, làm ngay Phase 1 · ✘ chỉ SSO + dấu vân tay trình duyệt | Passkey là lớp mạnh nhất web làm được, sinh trắc không rời máy; SSO dễ giả |
| Chặn Passkey đồng bộ (REQ-35) | ✔ Khóa thiết bị bổ sung (WebCrypto) · ✘ chỉ đọc loại trình duyệt · ✘ bắt Passkey không đồng bộ | Chặn được điều khiển máy tính từ xa; hai cách kia dễ giả hoặc không làm được trên web |
| Xác minh có mặt (REQ-06, 07) | ✔ Chỉ IP văn phòng trong hạn · ⏳ QR kiosk sau hạn | Văn phòng 6 tầng cần nhiều kiosk — là việc mua sắm, không kịp tuần này |
| Selfie (REQ-08) | ✔ Chụp mỗi sáng làm bằng chứng · ✘ nhận diện khuôn mặt | Người yêu cầu bỏ sinh trắc/AI; liveness trên web chưa đủ tin cậy |
| Thông báo (REQ-29 → 34) | ✔ Telegram (nhân viên chủ yếu dùng Telegram) · dự phòng Web Push · ✘ Zalo OA (phí, không kịp) · ✘ chấm công qua Telegram | Bot không thấy IP văn phòng, không có Passkey, một tài khoản đăng nhập nhiều máy |
| Bảng công (REQ-15) | ✔ Xuất Excel 2 sheet · ⏳ nối phần mềm lương | Làm được ngay, HR quen dùng |
| Đổi quà (REQ-26) | ✔ Phiếu QR, quầy xác nhận · ✘ ghi sổ tay | Đối soát tự động, không trừ trùng |

- **Phương pháp triển khai:** phát triển lặp theo 6 phase theo ngày (0 → 5), phase nào xong cũng deploy và dùng được; mỗi chức năng làm theo use case, nghiệm thu theo acceptance criteria của BRD. Người yêu cầu tự vibecode: Phase 1 khoảng 65%, toàn bộ khoảng 75% làm được bằng vibecode; phần mức B (Passkey, IP, công thức điểm, giữ điểm khi đổi quà) do Technical Supporter rà. Có đường cắt khi trễ: đổi quà → Telegram → selfie.
- **Đánh giá khả thi:**

| Khía cạnh | Phía tổ chức thụ hưởng | Phía dự án | Đánh giá |
|---|---|---|---|
| Kinh tế | HR bớt tổng hợp tay [Chưa xác nhận]; tăng đúng giờ; chi phí quà mô phỏng ~4,1 triệu đ/tháng | 42–59 phiên trong hạn, ~65–95 phiên toàn bộ; thu hồi vốn [Chưa xác nhận — cần đơn giá] | Có điều kiện — cần số liệu hiện trạng (Q-04) |
| Vận hành | Nhân viên cần điện thoại có vân tay/FaceID, dùng Wi-Fi công ty; HR thêm việc duyệt | Hạ tầng chuẩn công ty; proxy chuyển đúng IP thật | Có điều kiện — Q-17, Q-22 |
| Kỹ thuật | Không tích hợp bắt buộc | 75% vibecode; Supporter rà mức B | Đạt |
| Kế hoạch | Hạn 1 tuần; dùng thử 13/11; toàn công ty 16/11 | 6 phase, đường cắt | Có điều kiện — làm gần toàn thời gian |
| Chính trị – xã hội (gồm pháp lý) | Luật điểm minh bạch; trần dư công tránh làm quá sức | Đồng ý dữ liệu, chống tự duyệt, nhật ký | Có điều kiện — nội quy và điều khoản dữ liệu ban hành trước 15/11 |
| **Kết luận** | | | **Triển khai được** — điều kiện: Q-17, Q-22 trước 13/11; Supporter rà mức B; bám đường cắt |

## 5. Giả định và phụ thuộc của phương pháp
| ID | Giả định / phụ thuộc | Loại | Rủi ro nếu sai hoặc trễ | Biện pháp | Người theo dõi |
|---|---|---|---|---|---|
| A-02 | Chỉ tiêu BO là đề xuất | Giả định | Đo sai hiệu quả | Chốt chỉ tiêu khi có số liệu Q-04 | Nguyễn Minh Thuận |
| A-33 | Năng lực ~6 phiên/ngày kể cả cuối tuần | Giả định | Trễ hạn | Đường cắt; mốc kiểm tra 12:00 12/11, tối 13/11, tối 14/11 | Nguyễn Minh Thuận |
| A-37 | Quy tắc nửa ngày (< 240 phút = 0 công) | Giả định | Bảng công sai so với quy chế | HR xác nhận khi UAT | HR |
| A-39 | Giá trị giới hạn cứng điểm | Giả định | Điểm quá thấp/cao | Chỉnh trong code, có review | Nguyễn Minh Thuận |
| A-43 | Ngoại lệ thiết bị tối đa 14 ngày | Giả định | Ngoại lệ kéo dài làm yếu chống gian lận | HR theo dõi danh sách ngoại lệ | HR |
| A-44 | Mọi tài khoản SSO đăng nhập là nhân viên chấm công | Giả định | Bảng công có người không cần chấm | Q-24; Admin đánh dấu "Không chấm công" | Nguyễn Minh Thuận |
| A-45 | Từ chối camera: nhận lần chấm, gắn cờ, không hộp điểm | Giả định | Lách selfie | HR xem cờ "Thiếu selfie" | HR |
| A-47 | Cao điểm 100 người / 15 phút | Giả định | Chấm chậm giờ cao điểm | Thử tải trước 16/11 | Technical Supporter |
| DP-01 | IT cung cấp IP văn phòng (IPv4/IPv6), IP đi ra của VPN (Q-17) | Phụ thuộc | Không cho dùng thử được 13/11 | Trang "IP của tôi" từ Phase 0; hỏi IT ngay | Nguyễn Minh Thuận |
| DP-02 | Người duyệt thay cho Admin kiêm HR (Q-22) | Phụ thuộc | Thiết bị của chính người yêu cầu không được duyệt | Chỉ định BOD hoặc HR khác; tạm "duyệt khẩn" gắn cờ đỏ | Nguyễn Minh Thuận |
| DP-03 | Fado SSO client, DNS, HTTPS trên Coolify | Phụ thuộc | Không khởi tạo được Phase 0 | Làm ngay tối 11/11 | Technical Supporter |
| DP-04 | Passkey chạy ổn trên iPhone và Android | Phụ thuộc | Nhiều người không chấm được | Làm đầu tiên 12/11; ngoại lệ thiết bị | Technical Supporter |
| DP-05 | HR ban hành nội quy chấm công và điều khoản dữ liệu | Phụ thuộc | Không bật được selfie, không có chế tài | Hạn 15/11 | HR |
| DP-06 | Telegram truy cập được từ văn phòng và server (Q-19) | Phụ thuộc | Phần Telegram không chạy | Thông báo trong app vẫn đủ | IT, Technical Supporter |
| DP-07 | Quầy Solace: người đứng quầy, giờ mở (Q-03) | Phụ thuộc | Không mở được đổi quà | Phase 4 là mở rộng, dời được | Nguyễn Minh Thuận |
| DP-08 | IT chặn proxy/exit node, tách Wi-Fi (Q-21 — hoãn) | Phụ thuộc | Gian lận qua trạm trung chuyển (L-02) | Selfie, nội quy; phát hiện bất thường sau hạn | IT |

## 6. Các chuyển giao và mốc chuyển giao
| ID | Chuyển giao | Mô tả | Người nhận | Tiêu chí nghiệm thu |
|---|---|---|---|---|
| DL-01 | Bộ tài liệu thống nhất | PROJECT_CHARTER, BRD, TRACEABILITY | BOD, Product Owner | Hai bên phê duyệt |
| DL-02 | Phase 0 — Khởi tạo | FR-001 → FR-004, deploy `attendance.fadoai.com` | Product Owner | Đăng nhập SSO, cài app, nhật ký chạy trên bản thật |
| DL-03 | Phase 1 — Chấm công + Passkey + 4 tiêu chí vui | FR-005 → FR-020 | Product Owner, 5–10 người dùng thử | Mọi AC của FR-001 → FR-020 đạt trên iPhone + Android tại văn phòng |
| DL-04 | Phase 2 — Bằng chứng & sửa sai | FR-021 → FR-029 | Product Owner, HR | Mọi AC của FR-021 → FR-029 đạt; nội quy đã ban hành |
| DL-05 | Phase 3 — Đơn từ & bảng công | FR-033 → FR-037 | HR | AC đạt; Excel khớp màn hình |
| DL-06 | Mở rộng — Telegram | FR-030 → FR-032, FR-038 | Nhân viên, HR | AC đạt; lỗi Telegram không ảnh hưởng chấm công |
| DL-07 | Mở rộng — Đổi quà Solace | FR-039 → FR-041 | Nhân viên, quầy Solace | AC đạt; không trừ điểm trùng |
| DL-08 | Phát hành chính thức | Toàn bộ phần trong hạn | BOD, Product Owner | UAT từng vai trò; lệch công so với máy cũ ≤ 1%; từ chối oan ≤ 2%; không còn lỗi mức Cao |

| Mốc | Chuyển giao | Ngày dự kiến | Điều kiện qua mốc |
|---|---|---|---|
| M1 Thống nhất | DL-01 | 12/11/2026 | Charter Approved, BRD Baseline |
| M2 Thiết kế | SYSTEM_DESIGN, STYLE_DESIGN, BACKLOG | 12/11/2026 | Technical Supporter xác nhận |
| M3 Dùng thử | DL-02, DL-03 | Chiều T6 13/11/2026 (dự phòng sáng T2 16/11) | AC Phase 0–1 đạt; Q-17 đã có |
| M4 Toàn công ty dùng | DL-04, DL-05 | Sáng T2 16/11/2026 | AC Phase 2 đạt; nội quy, điều khoản ban hành |
| M5 Phát hành chính thức | DL-08 (+ DL-06, DL-07 nếu kịp) | 16:50 T4 18/11/2026 | Tiêu chí DL-08 |
| M6 Chốt tháng đầu | FR-018 | 01/12/2026 | Hạng tháng 11 chốt đúng một lần |
| M7 Đo kết quả | Báo cáo MOV | 12/2026 → 02/2027 | Có số liệu BO-01 → BO-06 |

## 7. Lợi ích từ các chuyển giao
| Chuyển giao | Lợi ích | Định lượng | Mục tiêu | Ghi nhận khi |
|---|---|---|---|---|
| DL-03, DL-05 | Hết sửa tay dữ liệu máy chấm công lỗi; bảng công tự tính | Giờ HR tổng hợp/tháng | [Chưa xác nhận] → ≤ 1 giờ (BO-02) | Chốt công tháng 12 |
| DL-03, DL-04 | Chống chấm hộ, chấm từ xa | % lần chấm có Passkey + IP | 100% (BO-03) | Hằng tháng |
| DL-03, DL-07 | Đi làm đúng giờ, không khí vui | % ngày đúng giờ; khảo sát | Tăng (BO-04); ≥ 4/5 (BO-05) | 2–3 tháng sau |
| DL-07 | Chi phí thưởng kiểm soát được | Chi phí/ngân sách | ≤ 100% (BO-06) | Hằng tháng |

- **Chi phí – lợi ích:** chi phí xây dựng 42–59 phiên vibecode trong hạn (~65–95 phiên toàn bộ); chi phí vận hành quà ~4,1 triệu đ/tháng (mô phỏng 100 người); lợi ích ròng và thời gian thu hồi [Chưa xác nhận — thiếu đơn giá giờ và số giờ HR hiện tại].

## 8. Nguồn lực và nơi cấp nguồn lực
| Nguồn lực | Chi tiết | Khối lượng / chi phí | Nơi cấp | Người duyệt |
|---|---|---|---|---|
| Nhân sự | Nguyễn Minh Thuận: thực hiện (vibecode), Technical Supporter, HR | ~6 phiên/ngày × 7 ngày | Fado | BOD |
| Nhân sự | IT văn phòng: IP, VPN, Wi-Fi | Vài giờ | Fado | BOD |
| Nhân sự | Người duyệt thay (Q-22), người rà bảo mật thứ hai | [Chưa xác nhận] | Fado | BOD |
| Hạ tầng | Coolify, PostgreSQL, storage nội bộ, Fado SSO, tên miền `attendance.fadoai.com` | Chuẩn công ty | Hạ tầng công ty | Technical Supporter |
| Hạ tầng | Bot Telegram | Miễn phí | Telegram | Technical Supporter |
| Ngân sách | Quà Solace | ~4–5 triệu đ/tháng, cấu hình được | Fado (thanh toán Solace theo báo cáo tháng) | BOD |

## 9. Vai trò và trách nhiệm của stakeholders
| Vai trò | Họ tên | Nhiệm vụ | Quyền hạn |
|---|---|---|---|
| Sponsor | BOD (ủy quyền cho Nguyễn Minh Thuận) | Cấp nguồn lực, ngân sách quà, gỡ vướng | Phê duyệt Charter, phạm vi, ngân sách; nghiệm thu cuối |
| Trưởng dự án | Nguyễn Minh Thuận | Xem bên dưới | Xem bên dưới |
| Product Owner (người yêu cầu) | Nguyễn Minh Thuận | Nghiệp vụ, ưu tiên, thử, nghiệm thu từng chức năng | Quyết định nghiệp vụ, cắt phạm vi khi trễ |
| Technical Supporter | Nguyễn Minh Thuận | Thẩm định, rà thiết kế, bảo mật, hạng mục mức B | Quyết định kỹ thuật, phát hành |
| Đầu mối HR | Nguyễn Minh Thuận | Quy chế công, luật điểm, nội quy, duyệt thiết bị và đơn | Quy tắc tính công, xử lý vi phạm |
| IT văn phòng | [Chưa xác nhận] | IP tĩnh, VPN, Wi-Fi | Hạ tầng mạng văn phòng |
| Nhân viên quầy Solace | [Chưa xác nhận — Q-03] | Xác nhận phiếu đổi quà | Danh mục còn/hết |

**Trưởng dự án — Nguyễn Minh Thuận:**
- **Nhiệm vụ:** giữ kế hoạch §6; điều phối IT, HR, quầy Solace; theo dõi tiến độ và rủi ro §5 ở các mốc kiểm tra; kiểm soát thay đổi yêu cầu theo PROPOSAL §3.3; báo cáo BOD ở mỗi mốc.
- **Quyền hạn:** phân công trong dự án; duyệt thay đổi Nhỏ, Vừa; đề xuất thay đổi phạm vi, mốc, nguồn lực lên BOD; tạm dừng chuyển giao chưa đạt tiêu chí; áp dụng đường cắt khi trễ.

> **Lưu ý về phân vai:** một người đang kiêm Trưởng dự án, Product Owner, Technical Supporter, HR và đại diện Sponsor. Để giữ nguyên tắc không tự duyệt (REQ-02) và có người thứ hai rà bảo mật, cần chốt Q-22 và nhờ thêm một người xem lại Passkey/IP trước mốc M4 (16/11).

## Phê duyệt
| Họ tên | Vai trò | Chữ ký | Ngày |
|---|---|---|---|
| BOD — ủy quyền Nguyễn Minh Thuận | Sponsor | Đã phê duyệt (Nguyễn Minh Thuận, theo ủy quyền) | 2026-11-12 |
| Nguyễn Minh Thuận | Trưởng dự án | Đã phê duyệt | 2026-11-12 |
| Nguyễn Minh Thuận | Technical Supporter | Đã phê duyệt | 2026-11-12 |

| Phiên bản | Ngày | Người sửa | Nội dung |
|---|---|---|---|
| 0.1 | 2026-11-12 | generate-docs | Bản Draft, sinh từ PROPOSAL v1.0 |
| 1.0 | 2026-11-12 | Nguyễn Minh Thuận | **Approved** — phê duyệt bởi Nguyễn Minh Thuận (Trưởng dự án, Technical Supporter, đại diện BOD theo ủy quyền) |
| 1.1 | 2026-11-16 | Nguyễn Minh Thuận | Bỏ HR chấm hộ (REQ-28) khỏi phạm vi theo PROPOSAL v1.1 — nhân viên tự chấm, không chấm được thì đơn bù công |
