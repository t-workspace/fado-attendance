---
title: PROPOSAL — Fado Attendance (Ứng dụng chấm công vui vẻ)
version: 1.1
status: Verified
scale: L (vượt ngưỡng L — 39 yêu cầu, 7 module)
feasibility: Phase 1: 65% 🟡 Vàng · Toàn bộ: 75% 🟢 Xanh
deadline: 2026-11-11 16:50 → 2026-11-18 16:50 (1 tuần)
requester: Nguyen Minh Thuan — Admin hệ thống (đồng thời là nhân viên chấm công)
sponsor: BOD — hiện ủy quyền quyết định cho Nguyễn Minh Thuận
verifier: Nguyễn Minh Thuận (Technical Supporter, kiêm người yêu cầu)
created: 2026-11-11
updated: 2026-11-16 (v1.1 — bỏ HR chấm hộ)
implementer: Nguyen Minh Thuan (người yêu cầu tự thực hiện bằng vibecode)
standard: FDVC-S02
---

# PROPOSAL — Fado Attendance

> Tên sản phẩm lấy tạm theo tên thư mục dự án `fado-attendance` [Giả định A-01].
> Mọi con số trong **Phụ lục A (quy tắc tính công & kinh tế điểm)** là đề xuất của BA theo yêu cầu "hãy cho tôi quy tắc tính điểm chuẩn" — tất cả gắn `[Giả định]`, chờ người yêu cầu và HR chốt.

## Tóm tắt đề xuất

| Mục              | Nội dung                                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vấn đề chính     | Fado (50–100 nhân viên) cần chấm công **tin cậy, khó gian lận** (chấm hộ, chấm từ xa), nhưng chấm công thường là việc nhàm chán → cần biến nó thành thói quen **được mong chờ** mà không tạo lỗ hổng chi phí quà tặng. Số liệu hiện trạng (tỉ lệ đi muộn, giờ HR tổng hợp công) `[Chưa xác nhận]` |
| Đề xuất          | Web app PWA nội bộ: chấm công bằng Passkey (vân tay/FaceID) + IP văn phòng + QR động + selfie; đơn phép / bù công / công tác; bảng công cho HR; lớp "hào hứng" gồm lời chúc, điểm ngẫu nhiên, điểm dư công, chuỗi đúng giờ, hạng chuyên cần tháng, đổi điểm lấy đồ ăn uống ở Solace               |
| Thời hạn | **1 tuần**: 16:50 T4 11/11/2026 → 16:50 T4 18/11/2026; người yêu cầu tự thực hiện; 6 phase, phase quan trọng làm trước, mỗi phase xong là dùng được |
| Phạm vi Phase 1 ⭐ | **Chấm công + Passkey + đủ 4 tiêu chí vui** (T5 12/11 → T7 14/11, cho dùng thử từ chiều 13/11): Passkey (vân tay/FaceID) + Wi-Fi văn phòng, tự tính công, lịch lễ; ① lời chúc, ② điểm dư công, ③ điểm ngẫu nhiên, ④ chuỗi đúng giờ + hạng chuyên cần tháng; ví điểm — REQ-04, 05, 06, 10, 11, 18, 19, 20, 21, 22, 23. Selfie, bù công ở Phase 2 (HR chấm hộ bỏ ở v1.1); đổi quà Phase 4; QR ở cửa để sau hạn |
| Bổ sung v0.7 — Telegram | Telegram bot làm **kênh thông báo**: biên nhận + lời chúc khi chấm, chúc mừng thành tích, báo việc cho HR/quầy (mở rộng Phase 2–3); nhắc nhở, vinh danh nhóm (sau hạn). **Không dùng Telegram để chấm công** (không có IP văn phòng, không có Passkey — §1.7) |
| Bổ sung v0.8 — Chống chấm từ xa | §1.8: rà 6 cách "ngồi nhà vẫn chấm" và cách chặn. Thêm **khóa thiết bị bổ sung** (REQ-35, Phase 2, trước khi cả công ty dùng 16/11), **nội quy chấm công** (REQ-36, HR), **cấu hình mạng văn phòng** (REQ-37, IT: VPN, proxy, tách Wi-Fi) |
| Bổ sung v0.9 — Chốt điểm mở | Tên miền **attendance.fadoai.com**; luật điểm cấu hình được nhưng có **giới hạn cứng** (Phụ lục A.12); nửa ngày = 0,5 công; mẫu Excel bảng công (A.13); **xử lý sự cố chấm công** (REQ-39, vì máy chấm công cũ hay lỗi); phòng ban & quản lý duyệt đơn (REQ-38, sau hạn) |
| Kết luận khả thi | **Triển khai được** — Phase 1: 65% (🟡 Vàng — nhiều công thức điểm mức B cần Supporter rà) · Toàn bộ: 75% (🟢 Xanh); cam kết trong hạn 42–59 phiên so với năng lực ~42 phiên → gần như chắc phải dời đổi quà sang sau hạn; điều kiện: chốt tên miền và kiểm IP thật trước sáng 12/11; Passkey làm và thử trên iPhone + Android ngay sáng 12/11; Supporter rà Passkey, IP, công thức điểm trước khi cho dùng thử 13/11 |
| Cần quyết định | Đã chốt hầu hết (v0.9). **Còn:** Q-17 IP văn phòng & VPN (IT, trước khi dùng thử 13/11); Q-19 Telegram truy cập được từ văn phòng/server; Q-22 người duyệt thay cho Admin kiêm HR; Q-23 ghép bảng công tháng 11 với máy chấm công cũ; Q-03 người đứng quầy Solace (trước 17/11) |

---

## 1. Yêu cầu và phương án khả thi

### 1.1 Bối cảnh và vấn đề

- **Tổ chức thụ hưởng và hiện trạng:** Toàn bộ nhân viên Fado, khoảng 50–100 người, làm việc tại văn phòng có Wi-Fi công ty với IP public tĩnh. Có quầy **Solace** (một góc nhỏ của Fado) bán đồ uống, bánh, mì gói (bảng giá ở Phụ lục B). Cách chấm công hiện tại `[Chưa xác nhận — Q-04]`.
- **Quy định giờ làm** (người yêu cầu nêu): 8 tiếng/ngày, không tính nghỉ trưa 12:00–13:00; giờ chuẩn 08:30–17:30; linh hoạt (08:00–17:00 hay 09:00–18:00 đều đủ công); không vào trước 07:30, không về sau 20:00; không tính Thứ 7, Chủ nhật, ngày lễ theo nhà nước.

| ID    | Vấn đề                                                                                                 | Hậu quả (kèm số liệu)                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| PP-01 | Cần ghi nhận giờ vào/ra chính xác, tự tính đủ công / thiếu công theo giờ linh hoạt. Hiện HR chấm công bằng **máy chấm công, máy hay lỗi** (người yêu cầu, v0.9) | Mất hoặc thiếu dữ liệu công, HR phải sửa tay; số lần lỗi và giờ xử lý mỗi tháng `[Chưa xác nhận — Q-04]` |
| PP-02 | Rủi ro gian lận chấm công: chấm hộ, chấm từ xa (gửi ảnh QR, dùng VPN), nhiều tài khoản trên một máy    | Trả công cho giờ không làm, mất công bằng giữa nhân viên: `[Chưa xác nhận — số vụ đã gặp, Q-04]`        |
| PP-03 | Chấm công là việc nhàm chán, không tạo động lực đi đúng giờ                                            | Tỉ lệ đi muộn, quên chấm công: `[Chưa xác nhận — Q-04]`                                                 |
| PP-04 | Đơn nghỉ phép, bù công, công tác cần một nơi tạo – duyệt – ghi nhận vào công                           | Đơn thất lạc, công tháng sai: `[Chưa xác nhận]`                                                         |
| PP-05 | Thưởng bằng điểm có thể thành **lỗ hổng kinh tế** nếu điểm quá rẻ hoặc dễ "cày" (người yêu cầu nêu rõ) | Chi phí quà vượt kiểm soát, nhân viên lách luật lấy điểm (ví dụ ở lại thêm 1–2 phút để có điểm dư công) |

| ID    | Mục tiêu                                                                       | MOV: hiện tại → mục tiêu                                                                                                              | Đo khi nào                        | Giải quyết   |
| ----- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------ |
| BO-01 | Mọi nhân viên chấm công qua ứng dụng, bảng công tự tính                        | `[Chưa xác nhận]` → 100% nhân viên dùng; ≤ 3% ngày công phải bù công [Giả định A-02]                                                  | 1 tháng sau go-live Phase 1       | PP-01        |
| BO-02 | Giảm thời gian HR tổng hợp bảng công                                           | `[Chưa xác nhận]` giờ/tháng → ≤ 1 giờ/tháng (xuất Excel) [Giả định A-02]                                                              | Kỳ chốt công đầu tiên sau go-live | PP-01, PP-04 |
| BO-03 | Mọi lần chấm có bằng chứng kiểm chứng được; bất thường được phát hiện và xử lý | `[Chưa xác nhận]` → 100% lần chấm có chữ ký Passkey + IP + QR; 100% cờ bất thường được HR xử lý trong 3 ngày làm việc [Giả định A-02] | Hằng tháng                        | PP-02        |
| BO-04 | Tăng tỉ lệ đi làm đúng giờ                                                     | `[Chưa xác nhận]` → tăng `[Chưa xác nhận]` điểm %                                                                                     | 3 tháng sau khi bật điểm thưởng   | PP-03        |
| BO-05 | Nhân viên thấy chấm công "vui"                                                 | Chưa đo → điểm khảo sát ≥ 4/5, ≥ 70% nhân viên đổi quà ít nhất 1 lần/tháng [Giả định A-02]                                            | 2 tháng sau khi mở đổi quà        | PP-03        |
| BO-06 | Chi phí quà nằm trong ngân sách                                                | Chưa có → ≤ ngân sách tháng do Sponsor duyệt (đề xuất mô phỏng ~4–5 triệu đ/tháng cho 100 người, Phụ lục A.8) [Giả định A-03]         | Hằng tháng                        | PP-05        |

- **Hồ sơ dự án:** Nội bộ · Web app PWA · Loại hệ thống: **Chấm công & nhân sự cơ bản + Quy trình phê duyệt + Gamification (điểm thưởng, đổi quà)** · Ba quyết định nền tảng: lưu dữ liệu **Có** (PostgreSQL); đăng nhập **Fado SSO** + Passkey gắn thiết bị để ký mỗi lần chấm; lưu tệp **Có** (ảnh selfie, lưu có thời hạn trên storage công ty).

### 1.2 Danh sách yêu cầu (Requirement Register)

**Module A — Nền tảng & tài khoản**

| ID     | Yêu cầu (ai, làm gì, kết quả mong đợi)                                                                                                                                                                                                    | Hậu quả nếu không đáp ứng                                                | Loại       | Nguồn                                                    | Ưu tiên | Giải quyết   |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------- | -------------------------------------------------------- | ------- | ------------ |
| REQ-01 | Mọi người đăng nhập bằng Fado SSO. Có các vai trò: **Nhân viên**, **HR**, **Admin hệ thống**, **Nhân viên quầy Solace** [Giả định A-04]; một người giữ được nhiều vai trò. Xong thì: mỗi người chỉ thấy chức năng và dữ liệu đúng vai trò | Người không có quyền xem hoặc sửa công của người khác                    | Chức năng  | Người yêu cầu                                            | P0 | PP-01, PP-02 |
| REQ-02 | Admin và HR **cũng là nhân viên**, chấm công như mọi người, và **không tự duyệt cho chính mình** (thiết bị, đơn từ, điều chỉnh công, điều chỉnh điểm) — phải do một HR/Admin khác duyệt (người duyệt thay khi Admin kiêm HR duy nhất cần duyệt cho chính mình: Q-22)                                                   | Người có quyền cao tự sửa công/điểm của mình, mất niềm tin toàn hệ thống | Ràng buộc  | Người yêu cầu ("tôi là admin nhưng cũng phải chấm công") | P0 | PP-02        |
| REQ-03 | Ứng dụng cài được lên màn hình chính điện thoại (PWA) trên iOS và Android, mở lên là vào màn hình chấm công                                                                                                                               | Nhân viên phải mở trình duyệt, gõ địa chỉ mỗi sáng → ngại dùng           | Chất lượng | Người yêu cầu                                            | P0 | BO-01        |
| REQ-04 | Nhân viên đăng ký **một thiết bị** bằng Passkey (khóa đăng nhập lưu trong máy, mở bằng vân tay/FaceID); HR duyệt trực tiếp mới được dùng. Đổi máy, mất máy → đăng ký lại, HR duyệt lại, máy cũ bị vô hiệu                                 | Một người chấm trên máy người khác; không biết máy nào là của ai         | Chức năng  | Người yêu cầu                                            | P0 | PP-02, BO-03 |
| REQ-38 | Admin quản lý **phòng ban** và gán **quản lý trực tiếp** cho từng nhân viên; quản lý xem công của nhân viên mình và duyệt đơn của họ (thay cho HR, theo Q-02) | HR phải duyệt mọi đơn; quản lý không theo dõi được nhóm mình | Chức năng | Người yêu cầu (Q-07, v0.9 — "đảm bảo chấm công trước") | P1 | PP-04 |

**Module B — Chấm công**

| ID     | Yêu cầu                                                                                                                                                                                                                                              | Hậu quả nếu không đáp ứng                              | Loại      | Nguồn                                     | Ưu tiên | Giải quyết   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------- | ----------------------------------------- | ------- | ------------ |
| REQ-05 | Nhân viên chấm **vào** và chấm **ra** trên website mở bằng điện thoại; mỗi lần chấm phải mở khóa vân tay/FaceID để máy **ký lên mã thử thách do server cấp** (dùng một lần, dữ liệu sinh trắc không rời máy). Xong thì: thấy giờ vào/ra đã ghi nhận, kèm lời chúc (REQ-18) | Không có dữ liệu công; chữ ký có thể bị dùng lại; người khác chấm thay trên máy mình | Chức năng | Người yêu cầu | P0 | PP-01, PP-02 |
| REQ-06 | Lần chấm chỉ hợp lệ khi đến từ **IP public của văn phòng** (danh sách IP do Admin cấu hình, gồm cả IPv6 nếu có); chặn các dải IP VPN được khai báo. **Trong hạn đây là lớp xác minh vị trí duy nhất.** Nhân viên phải dùng Wi-Fi công ty, không dùng 4G; ứng dụng báo rõ "Bạn chưa kết nối Wi-Fi Fado"  | Chấm công từ nhà/quán cà phê                           | Chức năng | Người yêu cầu                             | P0 | PP-02        |
| REQ-35 | **Khóa thiết bị bổ sung:** lúc đăng ký thiết bị, trình duyệt trên điện thoại tạo thêm một khóa riêng không xuất ra được, không đồng bộ sang máy khác; mỗi lần chấm phải ký bằng **cả Passkey lẫn khóa này**. Xong thì: chấm từ máy tính điều khiển từ xa (dùng Passkey được đồng bộ qua iCloud/Google) bị từ chối | Ngồi nhà điều khiển máy tính ở văn phòng là chấm được (L-03, §1.8) | Chức năng | Người yêu cầu ("ngồi nhà vẫn chấm được", v0.8) | P0 | PP-02 |
| REQ-07 | **(Sau hạn — v0.4)** Tablet/TV hiển thị **mã QR đổi mỗi 30 giây** [Giả định A-05]; nhân viên quét QR trong ứng dụng khi chấm; QR chỉ hợp lệ khi kèm IP văn phòng. Văn phòng 6 tầng → cần chốt đặt kiosk ở sảnh hay mỗi tầng | Chụp ảnh QR gửi cho người ở xa chấm hộ (trong hạn chấp nhận rủi ro này) | Chức năng | Người yêu cầu | P2 | PP-02 |
| REQ-08 | Chụp **selfie 1 lần/ngày** khi chấm vào làm bằng chứng; **không** nhận diện khuôn mặt, không AI, không thử thách quay đầu/chớp mắt. Chỉ HR xem được; ảnh tự xóa sau 60 ngày [Giả định A-06]; nhân viên đồng ý điều khoản dữ liệu trước lần dùng đầu  | Không có bằng chứng khi tranh chấp "ai đã chấm"        | Chức năng | Người yêu cầu ("chụp daily thôi")         | P0 | PP-02, BO-03 |
| REQ-09 | Ghi nhận **GPS làm tín hiệu phụ** nếu nhân viên cho phép; không chặn chấm công khi tắt GPS hoặc vị trí lệch, chỉ ghi vào hồ sơ bất thường                                                                                                            | Thiếu thêm một tín hiệu đối chiếu khi điều tra         | Chức năng | Người yêu cầu ("GPS chỉ là tín hiệu phụ") | P2 | PP-02        |
| REQ-10 | Hệ thống **tự tính công mỗi ngày** theo quy tắc Phụ lục A.1–A.3: giờ tính công trong khung 07:30–20:00, trừ 12:00–13:00, đủ 8 tiếng = đủ công; phân loại ngày **Đúng giờ / Đi muộn / Thiếu công / Thiếu chấm ra / Vắng / Nghỉ phép / Công tác / Lễ** | HR phải tính tay, dễ sai                               | Chức năng | Người yêu cầu                             | P0 | PP-01, BO-01 |
| REQ-11 | Admin cấu hình **lịch làm việc**: Thứ 2–Thứ 6, danh sách ngày lễ theo nhà nước từng năm, ngày nghỉ bù và ngày làm bù (nếu nhà nước hoán đổi)                                                                                                         | Hệ thống tính nhầm ngày lễ là ngày vắng, làm đứt chuỗi | Chức năng | Người yêu cầu                             | P0 | PP-01        |

**Module C — Đơn từ & bảng công**

| ID     | Yêu cầu                                                                                                                                                                                             | Hậu quả nếu không đáp ứng                       | Loại      | Nguồn                                                             | Ưu tiên | Giải quyết   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------- | ----------------------------------------------------------------- | ------- | ------------ |
| REQ-12 | Nhân viên tạo **đơn nghỉ phép** (ngày, cả ngày / nửa ngày sáng / nửa ngày chiều, loại phép, lý do); **HR hoặc quản lý trực tiếp** của nhân viên duyệt (trong hạn: HR duyệt; quản lý duyệt khi có REQ-38) hoặc từ chối kèm lý do; nhân viên thấy số ngày phép còn lại | Đơn thất lạc; ngày nghỉ có phép bị tính là vắng | Chức năng | Người yêu cầu                                                     | P0 | PP-04        |
| REQ-13 | Nhân viên tạo **đơn bù công** khi quên chấm, chấm lỗi hoặc quên / hỏng điện thoại (thay HR chấm hộ — v1.1) (ngày, giờ đề nghị, lý do); được duyệt thì công ngày đó được tính lại. Ngày được bù công **không nhận điểm** (Phụ lục A.4)                | Quên chấm một lần là mất công cả ngày           | Chức năng | Người yêu cầu                                                     | P0 | PP-04        |
| REQ-39 | HR **khai báo sự cố chấm công** (khung giờ, phạm vi) và **bù công hàng loạt** cho người bị ảnh hưởng, không tính vào hạn mức bù công, giữ chuỗi; nhân viên có nút "Báo lỗi chấm công" (Phụ lục A.14) | Hệ thống mới lỗi là lặp lại vấn đề của máy chấm công cũ: mất công, mất chuỗi, HR sửa tay | Chức năng | Người yêu cầu (Q-04, v0.9 — "máy chấm công hay lỗi, cần phương án xử lý") | P0 | PP-01 |
| REQ-14 | Nhân viên tạo **đơn công tác** (ngày, nơi đến, mục đích); được duyệt thì những ngày đó tính đủ công mà không cần chấm tại văn phòng                                                                 | Người đi công tác bị tính vắng                  | Chức năng | Người yêu cầu                                                     | P0 | PP-04        |
| REQ-28 | ~~**HR chấm hộ** cho nhân viên không có điện thoại phù hợp (hoặc quên/hỏng máy)~~ — **Bỏ (v1.1, 16/11/2026)**: người yêu cầu chốt mỗi người **tự chấm**; quên / hỏng / hết pin điện thoại thì tạo **đơn bù công** (REQ-13) | Người không có máy không chấm công được | Chức năng | Người yêu cầu (Q-05, v0.4) | P0 | PP-01, PP-02 |
| REQ-15 | Nhân viên xem **lịch công cá nhân** theo tháng; HR xem **bảng công tháng** toàn công ty (lọc theo người; theo phòng ban khi có REQ-38) và **xuất Excel** theo mẫu Phụ lục A.13 để tính lương                            | HR vẫn tổng hợp tay                             | Chức năng | Suy ra từ "giống chấm công các doanh nghiệp khác" [Giả định A-07] | P0 | PP-01, BO-02 |

**Module D — Chống gian lận & kiểm soát**

| ID     | Yêu cầu                                                                                                                                                                                                                                                                                                                                             | Hậu quả nếu không đáp ứng                                     | Loại       | Nguồn                            | Ưu tiên | Giải quyết          |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------- | -------------------------------- | ------- | ------------------- |
| REQ-16 | Server **tự phát hiện bất thường** và đưa vào hàng chờ HR xem xét, **không chặn cứng**: nhiều tài khoản trên cùng một máy; nhiều người chấm cách nhau vài giây từ cùng một máy; giờ chấm quá đều nhiều ngày liền; selfie bị lặp lại (ảnh trùng hoặc gần trùng); chấm ra sau 20:00. Ngày bị gắn cờ thì **điểm của ngày đó bị treo** tới khi HR xử lý | Gian lận không ai phát hiện; điểm bị "cày" bằng cách gian lận | Chức năng  | Người yêu cầu                    | P2 | PP-02, PP-05, BO-03 |
| REQ-17 | **Nhật ký thao tác** cho mọi lần duyệt, sửa công, sửa điểm, đổi cấu hình: ai, lúc nào, giá trị cũ → mới, lý do. Không ai xóa được nhật ký                                                                                                                                                                                                           | Không truy được ai đã sửa công/điểm                           | Chất lượng | Suy ra từ REQ-02 [Giả định A-08] | P0 | PP-02               |
| REQ-36 | HR ban hành **nội quy chấm công** trước 16/11: gian lận (chấm hộ ngoài quy trình, chấm từ xa, thủ thuật mạng) → hủy công ngày đó, thu hồi điểm ngày đó, đứt chuỗi, không xét hạng tháng, tái phạm xử lý theo nội quy lao động; nhân viên xác nhận đã đọc khi đăng ký thiết bị | Công nghệ không chặn hết; không có hậu quả thì người ta vẫn thử lách | Ràng buộc (quy trình) | Như REQ-35 | P0 | PP-02 |
| REQ-37 | IT cấu hình **mạng văn phòng**: VPN công ty không đi ra Internet bằng IP văn phòng (hoặc IP riêng, đưa vào danh sách chặn); chặn phần mềm VPN/proxy cá nhân và "exit node"; tách Wi-Fi nhân viên khỏi mạng máy bàn; mật khẩu Wi-Fi nhân viên đổi định kỳ (chặn proxy/exit node và tách Wi-Fi: **xem xét sau** theo v0.9 — chấp nhận rủi ro L-02 tới khi IT làm) | Ở nhà bật VPN hoặc đi qua máy ở văn phòng là có IP văn phòng (L-01, L-02, §1.8) | Ràng buộc (hạ tầng) | Như REQ-35 | P0 | PP-02 |

**Module E — Hào hứng (gamification)**

| ID     | Yêu cầu                                                                                                                                                                                                                                                                            | Hậu quả nếu không đáp ứng                                                 | Loại      | Nguồn                                           | Ưu tiên | Giải quyết   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------- | ----------------------------------------------- | ------- | ------------ |
| REQ-18 | **Lời chúc buổi sáng** khi chấm vào và **lời tạm biệt** khi chấm ra; nội dung xoay vòng từ kho câu do Admin/HR quản lý, có gọi tên, nhắc chuỗi đang có, điểm vừa nhận, giờ làm hôm nay                                                                                             | Chấm công vẫn khô khan                                                    | Chức năng | Người yêu cầu (tiêu chí vui 1)                  | P0 | PP-03, BO-05 |
| REQ-19 | **Điểm thưởng ngẫu nhiên** khi chấm vào đúng giờ: server quay số theo bảng khoảng điểm và xác suất cấu hình được, có trần mỗi tháng; điểm "treo" tới khi ngày đó đủ công mới được cộng (Phụ lục A.5)                                                                               | Không có bất ngờ mỗi sáng; hoặc chi phí không kiểm soát nếu không có trần | Chức năng | Người yêu cầu (tiêu chí vui 3)                  | P0 | PP-03, PP-05 |
| REQ-20 | **Điểm dư công**: chỉ tính khi làm **dư trên 10 phút** so với 8 tiếng, điểm tăng theo bậc thời gian, có trần mỗi ngày và mỗi tháng (Phụ lục A.6)                                                                                                                                   | Dư 1–2 phút cũng có điểm → cheat (người yêu cầu nêu)                      | Chức năng | Người yêu cầu (tiêu chí vui 2)                  | P0 | PP-03, PP-05 |
| REQ-21 | **Chuỗi đúng giờ (Attendance Streak)**: đếm số ngày làm việc đúng giờ liên tiếp, hiển thị 🔥 số ngày, lịch T2–T6 của 2 tuần gần nhất, mục tiêu và phần thưởng mốc tiếp theo; thưởng tại mốc 5/10/15/20 ngày; ngày lễ và nghỉ phép được duyệt **không làm đứt chuỗi** (Phụ lục A.4) | Không có động lực duy trì thói quen dài hạn                               | Chức năng | Người yêu cầu (tiêu chí 4A)                     | P0 | PP-03, BO-04 |
| REQ-22 | **Hạng chuyên cần tháng** (Kim cương / Vàng / Bạc) tính theo tỉ lệ ngày đúng giờ trong tháng, thưởng điểm khi chốt tháng; độc lập với chuỗi để người lỡ đứt chuỗi vẫn còn mục tiêu (Phụ lục A.7)                                                                                   | Đứt chuỗi đầu tháng là bỏ cuộc cả tháng                                   | Chức năng | Người yêu cầu (tiêu chí 4B)                     | P0 | PP-03, BO-04 |
| REQ-23 | **Ví điểm**: số dư, lịch sử từng lần cộng/trừ (nguồn, ngày), điểm sắp hết hạn; điểm ghi theo sổ cái không sửa được, điều chỉnh phải là một giao dịch mới có lý do; điểm không chuyển nhượng, không đổi tiền mặt (Phụ lục A.9)                                                      | Tranh cãi "sao tôi mất điểm"; sửa điểm không dấu vết                      | Chức năng | Suy ra từ tiêu chí vui 2–4 [Giả định A-09]      | P0 | PP-05        |
| REQ-24 | Admin **cấu hình quy tắc điểm** không cần sửa code: khoảng điểm và xác suất ngẫu nhiên, bậc dư công, mốc chuỗi, hạng tháng, trần ngày/tháng, hệ số quy đổi điểm – tiền, ngân sách tháng; **không vượt giới hạn cứng** ở Phụ lục A.12 (chặn điểm ngẫu nhiên quá cao); thay đổi chỉ áp dụng từ ngày hiệu lực trở đi                                                               | Mỗi lần chỉnh luật phải nhờ lập trình                                     | Chức năng | Người yêu cầu ("config điểm thưởng theo range") | P2 | PP-05, BO-06 |

**Module F — Đổi quà ở Solace**

| ID     | Yêu cầu                                                                                                                                                                                                      | Hậu quả nếu không đáp ứng                                         | Loại      | Nguồn                                   | Ưu tiên | Giải quyết          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | --------- | --------------------------------------- | ------- | ------------------- |
| REQ-25 | **Danh mục quà Solace**: tên món, giá bán (đ), giá điểm (tự tính theo hệ số, Phụ lục A.10), trạng thái Còn / Tạm hết; Admin hoặc quầy Solace cập nhật. Món phụ thu (ví dụ "Tẩy đá 2.000 đ") không đổi riêng  | Đổi món đã hết; giá điểm lệch giá thật                            | Chức năng | Người yêu cầu                           | P1 | PP-05               |
| REQ-26 | Nhân viên chọn món → nhận **phiếu đổi có mã QR hiệu lực 15 phút** (điểm bị giữ) → nhân viên quầy Solace quét/xác nhận đã giao → trừ điểm; hết hạn thì trả điểm. Giới hạn số lượt đổi mỗi ngày (Phụ lục A.10) | Đổi quà không kiểm soát, quầy không biết ai đã đổi                | Chức năng | Người yêu cầu                           | P1 | PP-03, PP-05, BO-05 |
| REQ-27 | Báo cáo tháng: điểm phát ra theo nguồn, điểm đã đổi, **quy ra tiền** theo giá bán, món đổi nhiều nhất; cảnh báo khi chi phí đạt 80% ngân sách tháng                                                          | Không biết quà đang tốn bao nhiêu; lỗ hổng kinh tế phát hiện muộn | Chức năng | Người yêu cầu ("tránh lỗ hổng kinh tế") | P1 | PP-05, BO-06        |

**Module G — Thông báo qua Telegram (bổ sung v0.7)**

| ID | Yêu cầu | Hậu quả nếu không đáp ứng | Loại | Nguồn | Ưu tiên | Giải quyết |
|---|---|---|---|---|---|---|
| REQ-29 | Nhân viên **tự chọn** liên kết tài khoản Telegram với app bằng đường link có mã dùng một lần (hết hạn 10 phút); hủy liên kết bất cứ lúc nào (trong app hoặc /stop). Không liên kết vẫn dùng app đầy đủ | Gửi tin cho người chưa đồng ý; gửi nhầm người | Chức năng | Người yêu cầu (v0.7) | P1 | PP-03 |
| REQ-30 | Bot gửi **biên nhận + lời chúc** ngay sau mỗi lần chấm vào/ra: giờ chấm, điểm (treo), chuỗi, giờ làm, dư công; kèm nút "Không phải tôi" để báo HR khi có người chấm thay | Mất một điểm chạm vui; không phát hiện được ngay khi bị chấm thay | Chức năng | Người yêu cầu (v0.7) | P1 | PP-02, PP-03 |
| REQ-31 | Bot gửi **chúc mừng thành tích**: đạt mốc chuỗi, trúng Jackpot, lên hạng tháng, nhận điểm hạng khi chốt tháng | Thành tích chỉ thấy khi mở app, giảm hào hứng | Chức năng | Người yêu cầu (v0.7) | P1 | PP-03, BO-05 |
| REQ-32 | Bot **nhắc nhở**: quên chấm ra lúc 19:30 [Giả định A-36], chuỗi sắp đạt mốc, điểm sắp hết hạn | Nhiều đơn bù công vì quên chấm ra | Chức năng | BA đề xuất, người yêu cầu cho phép "cái nào thích hợp thì tích hợp" | P2 | PP-01, PP-03 |
| REQ-33 | Bot **báo việc cần làm** cho HR (thiết bị chờ duyệt, đơn chờ duyệt) và quầy Solace (phiếu đổi quà mới), kèm nút mở đúng màn hình trong app; **không duyệt trong chat** | HR chậm duyệt, nhân viên chờ lâu | Chức năng | Như REQ-32 | P1 | PP-04 |
| REQ-34 | Bot đăng **vinh danh** lên nhóm Telegram công ty: Jackpot, chuỗi 20 ngày, hạng Kim cương; chỉ tin tích cực, chỉ người tự chọn tham gia, không bao giờ đăng đi muộn/vắng | Thiếu ghi nhận công khai | Chức năng | Như REQ-32 | P2 | PP-03, BO-05 |

> Ghi chú: mô tả gốc liệt kê "4 tiêu chí" nhưng có 5 dòng — dòng 4 và 5 trùng nhau (Chuyên cần: chuỗi + điểm chuyên cần), BA gộp thành REQ-21 và REQ-22.

### 1.3 Phương án giải quyết

| REQ        | PA  | Mô tả                                                                            | Ưu điểm                                                              | Nhược điểm                                                                                                                                                                                  | Chọn                             |
| ---------- | --- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| REQ-04, 05 | A   | Passkey gắn tài khoản + HR duyệt thiết bị; mỗi lần chấm ký challenge             | Mạnh nhất mà web làm được, gần như miễn phí, sinh trắc không rời máy | Passkey trên iPhone/Android có thể **đồng bộ** sang máy khác cùng tài khoản Apple/Google, và iOS cho phép **chia sẻ passkey** → "1 thiết bị" không tuyệt đối (giảm bằng REQ-06, 07, 08, 16) | ✔ Phase 1 (người yêu cầu chốt, v0.5) |
| REQ-04, 05 | B   | Chỉ đăng nhập SSO + "dấu vân tay trình duyệt"                                    | Dễ làm                                                               | Dễ giả, không cần người thật mở khóa                                                                                                                                                        | —                                |
| REQ-35 | A | Khóa thiết bị bổ sung tạo bằng trình duyệt (WebCrypto), lưu trong bộ nhớ của trình duyệt trên điện thoại | Chặn được Passkey đồng bộ sang máy khác; không cần cài gì thêm | Xóa dữ liệu trình duyệt / đổi trình duyệt / cài lại app → phải đăng ký lại, HR duyệt lại | ✔ |
| REQ-35 | B | Chỉ cho chấm từ điện thoại (đọc loại trình duyệt) | Dễ làm | Dễ giả loại trình duyệt | — (chỉ dùng làm tín hiệu phụ) |
| REQ-35 | C | Bắt buộc Passkey không đồng bộ | Chặn tận gốc | iPhone/Android trên web luôn đồng bộ Passkey, không bắt buộc được | Không làm được trên web |
| REQ-06, 07 | A   | IP văn phòng **và** QR động 30 giây                                              | Hai lớp: ở xa không có IP, có IP (VPN) không có QR                   | Cần tablet/TV ở cửa; cần hạ tầng chuyển đúng IP thật về server                                                                                                                              | Sau hạn (6 tầng cần nhiều kiosk) |
| REQ-06, 07 | B   | Chỉ IP văn phòng                                                                 | Không cần thiết bị ở cửa                                             | VPN công ty hoặc ai đó phát Wi-Fi ra ngoài là lách được                                                                                                                                     | ✔ Trong hạn (người yêu cầu chọn, v0.4) |
| REQ-08     | A   | Selfie 1 lần/ngày làm bằng chứng, HR xem khi có cờ                               | Đơn giản, không xử lý sinh trắc ở server                             | Không tự phát hiện người thay thế                                                                                                                                                           | ✔ (người yêu cầu chốt) |
| REQ-08     | B   | Đối chiếu khuôn mặt 1:1 (InsightFace/MediaPipe) + thử thách quay đầu, chớp mắt   | Phát hiện người thay thế                                             | Là dữ liệu sinh trắc (nhạy cảm), liveness trên web chưa đủ tin cậy, tốn công                                                                                                                | Ngoài phạm vi (người yêu cầu bỏ) |
| REQ-15     | A   | Xuất Excel bảng công tháng                                                       | Làm ngay, HR quen dùng                                               | Vẫn nhập tay sang phần mềm lương                                                                                                                                                            | ✔ |
| REQ-15     | B   | Đẩy tự động sang phần mềm lương                                                  | Hết nhập tay                                                         | Chưa biết Fado dùng phần mềm lương gì (Q-08)                                                                                                                                                | Phase sau |
| REQ-19     | A   | Quay điểm khi chấm **vào** đúng giờ; chấm ra là "tổng kết ngày" (dư công, chuỗi) | Mỗi đầu ngày có bất ngờ, cuối ngày có kết quả; chi phí dễ đoán       | Chấm ra ít "hồi hộp" hơn                                                                                                                                                                    | ✔ [Giả định A-10] |
| REQ-19     | B   | Quay cả lúc vào và lúc ra, chia đôi khoảng điểm                                  | Hai lần vui mỗi ngày                                                 | Gấp đôi số lần quay, khó cân trần                                                                                                                                                           | — |
| REQ-26     | A   | Phiếu đổi QR trong app, quầy Solace xác nhận trên màn hình của quầy              | Kiểm soát chặt, đối soát tự động                                     | Quầy cần một thiết bị và một người xác nhận                                                                                                                                                 | ✔ |
| REQ-26     | B   | Không phần mềm: nhân viên đưa màn hình số dư, quầy ghi sổ/Google Sheet           | Không cần làm gì                                                     | Dễ sai, không trừ điểm tự động, đổi trùng                                                                                                                                                   | — |
| REQ-29–34 | A | Telegram bot gửi thông báo một chiều (Bot API) | Miễn phí, nhanh làm, tin đến ngay, có nút bấm | Phụ thuộc truy cập Telegram ở Việt Nam (từng bị chặn 5–7/2025); chỉ có ích nếu nhân viên dùng Telegram | ✔ nếu Q-18, Q-19 đạt |
| REQ-29–34 | B | Thông báo đẩy của PWA (Web Push) | Không phụ thuộc bên thứ ba | iPhone chỉ nhận khi đã cài app lên màn hình chính (iOS ≥ 16.4); không có nhóm chung | Dự phòng |
| REQ-29–34 | C | Zalo OA / ZNS | Nhân viên Việt Nam dùng nhiều | Có phí, cần đăng ký tài khoản doanh nghiệp, không kịp trong tuần | Phase sau nếu Q-18 cho thấy Zalo phổ biến hơn |
| Chấm công qua Telegram | — | Chấm bằng lệnh bot hoặc Telegram Mini App | Tiện, không cần mở app | Không có IP văn phòng (bot), không có Passkey, một tài khoản đăng nhập nhiều máy (§1.7) | ❌ Không dùng |

### 1.4 Đánh giá khả thi từ hai phía

**Gate pháp lý:** Đạt — chấm công nhân viên có thông báo và đồng ý là mục đích hợp pháp. Các điểm cần làm đúng luật (không làm ngưng dự án): ảnh selfie và vị trí GPS là **dữ liệu cá nhân** → phải thông báo mục đích, xin đồng ý, giới hạn người xem và thời gian lưu theo Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025 (HR/pháp chế xác nhận); vân tay/FaceID **chỉ xử lý trong máy nhân viên**, server không nhận dữ liệu sinh trắc; điểm thưởng dư công **không thay thế tiền làm thêm giờ** theo Bộ luật Lao động 2019 (làm thêm theo yêu cầu công ty vẫn đi quy trình riêng).

| Khía cạnh          | Phía tổ chức thụ hưởng                                                                                                                                                                                                             | Phía dự án                                                                                                                                                          | Đánh giá                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Kinh tế            | BO-01, BO-02: HR bớt tổng hợp tay `[Chưa xác nhận số giờ]`; BO-04 tăng đúng giờ. Chi phí quà mô phỏng ~4,1 triệu đ/tháng cho 100 người (Phụ lục A.8)                                                                               | 42–59 phiên vibecode trong hạn 1 tuần, ~65–95 phiên toàn bộ (§1.5); thiết bị kiosk: tận dụng tablet/TV cũ (theo lời người yêu cầu); thu hồi vốn `[Chưa xác nhận — cần đơn giá từ Supporter]` | Có điều kiện — cần MOV hiện trạng (Q-04) và Sponsor duyệt ngân sách quà (Q-03) |
| Vận hành           | Nhân viên đều cần điện thoại có vân tay/FaceID [Giả định A-11] và phải bật Wi-Fi công ty; thêm 10–15 giây mỗi lần chấm (mở khóa vân tay/FaceID từ Phase 1; selfie từ Phase 2; QR để sau hạn); HR thêm việc duyệt thiết bị và xử lý cờ; quầy Solace thêm việc xác nhận phiếu | Hạ tầng chuẩn công ty (Fado SSO, Coolify, storage nội bộ); reverse proxy phải chuyển đúng IP thật của người dùng; kiosk cần chạy cả ngày                            | Có điều kiện — Q-05 (người không có máy phù hợp), Q-03 (người vận hành quầy)   |
| Kỹ thuật           | Không tích hợp hệ thống ngoài ở Phase 1–3                                                                                                                                                                                          | 80% vibecode; Supporter rà Passkey (WebAuthn), xác minh IP/QR, tính công, động cơ điểm, giữ điểm khi đổi quà (tránh trừ trùng)                                      | Đạt (với Supporter rà mức B)                                                   |
| Kế hoạch | Hạn 1 tuần (11/11 16:50 → 18/11 16:50); pilot 5–10 người từ chiều 13/11; HR, IT, quầy Solace trả lời đúng mốc ở §1.5 | Người yêu cầu tự làm; 6 phase theo ngày; cam kết 42–59 phiên ≈ 6–8 phiên/ngày kể cả cuối tuần; có đường cắt khi trễ | Có điều kiện — chỉ đạt khi làm gần toàn thời gian và câu hỏi chặn được trả lời đúng hạn; bắt buộc trong hạn Phase 0–2 |
| Chính trị – xã hội | Ảnh hưởng thói quen toàn công ty; luật điểm phải minh bạch, công bằng cho người hay đi công tác/nghỉ phép; tránh khuyến khích ở lại quá muộn (trần dư công 2 giờ, khóa 20:00)                                                      | Dữ liệu cá nhân (ảnh, vị trí) → đồng ý, thời hạn lưu, chỉ HR xem; Admin cũng là nhân viên → chống tự duyệt (REQ-02) + nhật ký (REQ-17)                              | Có điều kiện — HR/pháp chế duyệt văn bản đồng ý dữ liệu và thông báo luật điểm |

| REQ    | Phương án                          | Mức | Kết luận             | Điều kiện / cần điều chỉnh                                                                      | Phase   |
| ------ | ---------------------------------- | --- | -------------------- | ----------------------------------------------------------------------------------------------- | ------- |
| REQ-01 | Fado SSO + vai trò                 | B   | Khả thi              | —                                                                                               | 0 |
| REQ-02 | Chặn tự duyệt ở mọi luồng          | B   | Khả thi              | Supporter rà phân quyền                                                                         | 0 |
| REQ-03 | PWA                                | A   | Khả thi              | iOS ≥ 16.4 để camera chạy ổn trong PWA [Giả định A-11]                                          | 0 |
| REQ-04 | PA A, làm đầu tiên sáng 12/11 | B | Khả thi có điều kiện | Tên miền chính thức chốt trước 12/11; thử trên iPhone + Android; Supporter rà WebAuthn; chấp nhận rủi ro passkey đồng bộ/chia sẻ; dự phòng "ngoại lệ thiết bị" do HR bật | 1 |
| REQ-05 | PA A (Passkey ngay Phase 1) | B | Khả thi có điều kiện | Như REQ-04 | 1 |
| REQ-06 | PA B trong hạn (chỉ IP), PA A sau hạn | B | Khả thi có điều kiện | IT cung cấp IP public tĩnh (IPv4 + IPv6) và xác nhận VPN công ty không đi ra bằng IP văn phòng (Q-17); Supporter rà cấu hình giữ IP thật | 1 |
| REQ-07 | PA A, làm sau hạn | B | Khả thi có điều kiện | Chốt vị trí và số kiosk cho 6 tầng; mua/tận dụng thiết bị | Sau hạn |
| REQ-08 | PA A | B | Khả thi có điều kiện | HR đã đồng ý lưu 60 ngày, chỉ HR xem (v0.9); HR ban hành văn bản đồng ý dữ liệu trước 15/11; Supporter chốt nơi lưu ảnh và tự xóa | 2 |
| REQ-09 | Ghi nhận GPS, không chặn           | A   | Khả thi có điều kiện | Xin đồng ý vị trí, chỉ lấy tại thời điểm chấm                                                   | Sau hạn |
| REQ-10 | Quy tắc Phụ lục A.1–A.3            | B   | Khả thi có điều kiện | Q-01, Q-11 đã chốt; Q-06 (nửa ngày phép) chốt trước Phase 3                                                            | 1 |
| REQ-11 | Admin nhập lịch theo năm           | A   | Khả thi              | —                                                                                               | 1 |
| REQ-12 | Đơn + duyệt 1 cấp (HR; quản lý trực tiếp khi có REQ-38) + nửa ngày | B | Khả thi | Q-02, Q-06 đã chốt phần trong hạn (v0.9); số dư phép sau hạn | 3 |
| REQ-13 | Đơn + duyệt 1 cấp                  | A   | Khả thi              | —                                                                                               | 2 |
| REQ-14 | Đơn + duyệt 1 cấp                  | A   | Khả thi              | —                                                                                               | 3 |
| REQ-28 | ~~HR chấm hộ, bắt buộc lý do, ghi nhật ký~~ — **Bỏ (v1.1, 16/11/2026)** | — | — | — | — |
| REQ-15 | PA A (Excel theo mẫu A.13) | A | Khả thi | — | 3 |
| REQ-16 | Luật bất thường + hàng chờ HR      | B   | Khả thi              | So trùng ảnh bằng "dấu vân tay ảnh" (perceptual hash), không phải AI nhận diện                  | Sau hạn |
| REQ-17 | Nhật ký chỉ ghi thêm               | A   | Khả thi              | —                                                                                               | 0 |
| REQ-18 | Kho câu + biến (tên, chuỗi, điểm)  | A   | Khả thi              | —                                                                                               | 1 |
| REQ-19 | PA A, quay ở server                | B   | Khả thi              | Số ngẫu nhiên sinh ở server, client chỉ chạy hiệu ứng                                           | 1 |
| REQ-20 | Bậc thang Phụ lục A.6 | B | Khả thi | HR đã xác nhận điểm dư công chỉ là phần thưởng, không thay tiền làm thêm giờ (v0.9) | 1 |
| REQ-21 | Phụ lục A.4                        | B   | Khả thi              | Phụ thuộc REQ-11, REQ-12                                                                        | 1 |
| REQ-22 | Phụ lục A.7                        | B   | Khả thi              | Chạy chốt tháng tự động                                                                         | 1 |
| REQ-23 | Sổ cái điểm                        | B   | Khả thi              | —                                                                                               | 1 |
| REQ-24 | Màn hình cấu hình có ngày hiệu lực + giới hạn cứng A.12 | A | Khả thi | Trong hạn: quy tắc lưu trong database, kiểm giới hạn cứng khi lưu; màn hình sau hạn | Sau hạn |
| REQ-25 | Danh mục + hệ số                   | A   | Khả thi              | —                                                                                               | 4 |
| REQ-26 | PA A                               | B   | Khả thi có điều kiện | Quầy Solace có thiết bị + người xác nhận (Q-03)                                                 | 4 |
| REQ-27 | Báo cáo + cảnh báo ngân sách       | A   | Khả thi              | Sponsor chốt ngân sách (Q-03)                                                                   | 4 |
| REQ-29 | Liên kết bằng mã một lần qua webhook | B | Khả thi có điều kiện | Q-18, Q-19; webhook có mã bí mật | 2 (mở rộng) |
| REQ-30 | Gửi nền sau khi chấm | A | Khả thi có điều kiện | Như REQ-29; lỗi Telegram không ảnh hưởng chấm công (T-12) | 2 (mở rộng) |
| REQ-31 | Gửi khi có sự kiện điểm | A | Khả thi có điều kiện | Như REQ-29 | 2 (mở rộng) |
| REQ-32 | Tác vụ chạy theo giờ | B | Khả thi có điều kiện | Cần lịch chạy tự động trên Coolify | Sau hạn |
| REQ-33 | Gửi kèm link mở app | A | Khả thi có điều kiện | Như REQ-29 | 3 (mở rộng) |
| REQ-34 | Bot đăng vào nhóm | A | Khả thi có điều kiện | Có nhóm công ty, nhân viên đồng ý (Q-20) | Sau hạn |
| REQ-35 | PA A | B | Khả thi có điều kiện | Nhân viên iPhone **phải cài app lên màn hình chính** (Safari có thể xóa bộ nhớ của trang web không dùng 7 ngày, app đã cài thì không) — T-13; Supporter rà | 2 |
| REQ-36 | Văn bản HR + màn hình xác nhận đã đọc | A | Khả thi có điều kiện | HR soạn và ban hành trước 16/11 | 2 |
| REQ-37 | Cấu hình mạng | — (không phải code) | Khả thi có điều kiện | L-01 (VPN) trước 13/11 (Q-17); L-02 và tách Wi-Fi hoãn (Q-21) — chấp nhận rủi ro tới khi làm | 1 |
| REQ-38 | Bảng phòng ban, gán quản lý | A | Khả thi | — | Sau hạn |
| REQ-39 | Khai báo sự cố, bù công hàng loạt | A | Khả thi | — | 2 |

### 1.5 Phạm vi, phân phase và ước lượng

**Thời hạn:** bắt đầu **16:50 thứ Tư 11/11/2026**, hạn **16:50 thứ Tư 18/11/2026** (7 ngày lịch, kể cả cuối tuần). Người yêu cầu **tự thực hiện** bằng vibecode. **Năng lực giả định: ~6 phiên/ngày ≈ 42 phiên cả tuần** [Giả định A-33].

**Nguyên tắc (v0.6 — người yêu cầu chốt):**
1. **Phase 1 = chấm công + Passkey + đủ 4 tiêu chí vui**: (1) lời chúc sáng/tạm biệt, (2) điểm dư công, (3) điểm ngẫu nhiên, (4) chuyên cần = chuỗi đúng giờ + hạng chuyên cần tháng. Đây là phần **không cắt**.
2. Phase nào xong cũng **deploy và dùng được ngay**; phần rủi ro nhất (Passkey + IP) làm **đầu tiên**, sáng 12/11, thử trên iPhone và Android thật tại văn phòng.
3. Phase 1 kéo dài **T5 12/11 → T7 14/11**, tận dụng thứ 7 (không có người dùng thật) làm vùng đệm; **cho dùng thử từ chiều T6 13/11** với phần đã xong, đủ Phase 1 cho toàn công ty từ **sáng T2 16/11**.
4. Thiết bị ngoài (kiosk QR cho 6 tầng) để **sau hạn**. Đổi quà Solace ở Phase 4 (người yêu cầu xác nhận giữ Phase 4, làm nếu kịp) — điểm vẫn tích từ ngày đầu.
5. Quy tắc điểm Phase 1 lưu trong database (seed, sửa được), màn hình cấu hình để sau hạn.

| Phase | Thời gian | Xong thì thấy gì | Yêu cầu | Phiên (gồm thử ~30%) |
|---|---|---|---|---|
| **0 — Khởi tạo** | T4 11/11, 16:50 → tối | App đăng nhập Fado SSO, cài lên điện thoại, đúng vai trò, nhật ký thao tác; **deploy khung lên Coolify với tên miền chính thức** | REQ-01, 02, 03, 17 | 4–6 |
| **1 — Chấm công + Passkey + 4 tiêu chí vui** ⭐ | **T5 12/11:** Passkey, IP, chấm vào/ra. **T6 13/11:** tính công, lời chúc, hộp điểm, dư công, chuỗi, ví → **chiều cho dùng thử**. **T7 14/11:** hạng chuyên cần tháng, hoàn thiện, sửa lỗi | Đăng ký điện thoại bằng Passkey, HR duyệt; mỗi lần chấm **mở khóa vân tay/FaceID** + Wi-Fi văn phòng; tự tính công; **lời chúc**, **mở hộp điểm**, **điểm dư công** khi chấm ra, **🔥 chuỗi đúng giờ** + mốc thưởng, **hạng tháng tạm tính** (💎/🥇/🥈), ví điểm | REQ-04, 05, 06, 10, 11, 18, 19, 20, 21, 22, 23 (rút gọn) | 20–27 |
| **2 — Bằng chứng & sửa sai** | CN 15/11 | **Khóa thiết bị bổ sung** (chặn chấm từ máy tính điều khiển từ xa); selfie mỗi sáng; **đơn bù công**; ~~HR chấm hộ~~ (bỏ v1.1); **khai báo sự cố, bù công hàng loạt** | REQ-35, 08, 13, 39 | 9–12 |
| 2+ — Telegram *(mở rộng)* | CN 15/11, sau khi xong Phase 2 | Kết nối Telegram; biên nhận + lời chúc khi chấm vào/ra; chúc mừng mốc chuỗi, Jackpot, hạng | REQ-29, 30, 31 | 3–5 |
| **3 — Đơn từ & bảng công** | T2 16/11 | Đơn nghỉ phép cả ngày / nửa ngày (chưa tính số dư), công tác; HR xem bảng công tháng, **xuất Excel** (mẫu A.13) | REQ-12 (rút gọn), 14, 15 | 7–10 |
| 3+ — Telegram cho HR *(mở rộng)* | T2 16/11 | Bot báo HR thiết bị/đơn chờ duyệt (và quầy Solace nếu có Phase 4) | REQ-33 | 1–2 |
| **4 — Đổi quà Solace** 🎁 *(mở rộng)* | T3 17/11 | Danh mục Solace; đổi quà bằng phiếu QR, quầy xác nhận; báo cáo chi phí | REQ-25, 26, 27 | 6–8 |
| **5 — Ổn định & phát hành** | T4 18/11 → 16:50 | Sửa lỗi, thử với mọi vai trò, phát hành chính thức, hướng dẫn ngắn | — | 2–4 |
| **Sau hạn** | 19/11 → 30/11 | Phòng ban & quản lý trực tiếp duyệt đơn; luật bất thường; màn hình cấu hình điểm; kiosk QR (6 tầng); GPS; số dư phép; so trùng selfie; hạn dùng điểm; Telegram nhắc nhở và vinh danh nhóm | REQ-38, 16, 24, 07, 09, phần còn lại của REQ-12, 23; REQ-32, 34 | 13–20 |

| Tổng | Phiên | So với năng lực ~42 phiên |
|---|---|---|
| **Cam kết trong hạn** (Phase 0, 1, 2, 3, 5) | **42–59** | **Sát đến vượt** → bám đường cắt bên dưới |
| Mục tiêu mở rộng: Telegram (2+, 3+) | 4–7 | Làm ngay sau Phase 2, 3 nếu đúng lịch |
| Mục tiêu mở rộng (Phase 4) | 6–8 | Chỉ làm khi xong Phase 3 trước tối 16/11 |
| Toàn bộ phạm vi (gồm sau hạn) | **~65–95** | |

**Vì sao vẫn làm được 4 tiêu chí vui trong Phase 1:**
- **Dư công** tính ngay lúc chấm ra (đã có giờ vào/ra và phút làm thực từ động cơ tính công) → chỉ thêm bảng bậc điểm, ~1–2 phiên.
- **Hạng tháng** hiển thị **tạm tính** ngay trong tháng từ dữ liệu ngày công; điểm hạng chỉ **cộng khi chốt tháng** — lần đầu là **ngày làm việc đầu tiên của tháng 12**, lúc đó đơn nghỉ phép / công tác (Phase 3) đã có nên tỉ lệ được tính đúng. Không cần job chạy theo lịch: lần đầu có người mở app sau khi hết tháng thì hệ thống chốt (chỉ chốt một lần).
- **Chuỗi và hạng tháng đều tính lại từ dữ liệu ngày công**, nên đơn bù công / nghỉ phép được duyệt ở Phase 2–3 tự sửa lại cho những ngày trước.

**Phương án dự phòng Passkey — "ngoại lệ thiết bị":** máy nào không chạy được Passkey thì HR bật ngoại lệ cho riêng người đó: chấm bằng phiên SSO + Wi-Fi văn phòng, có gắn nhãn và ghi nhật ký. Không ai bị chặn chấm công vì lỗi Passkey. Điều kiện bắt buộc: **tên miền chính thức chốt trước sáng 12/11** (T-05) và có ít nhất 1 iPhone + 1 Android để thử.

**Đường cắt nếu trễ** (cắt theo thứ tự):
1. Phase 4 (đổi quà) → sau hạn; điểm vẫn tích, thông báo "quầy đổi quà mở ngày …". **Kế đến:** Telegram mở rộng (REQ-29, 30, 31, 33) → sau hạn; lời chúc và thành tích vẫn hiện trong app.
2. Selfie (REQ-08) → sau hạn.
3. Đơn công tác (REQ-14) → sau hạn; tạm dùng bù công cho ngày công tác.
4. Bảng công chỉ xuất Excel, chưa có màn hình lọc.
5. **Không cắt**: toàn bộ Phase 0 và Phase 1 (chấm công, Passkey, 4 tiêu chí vui), khóa thiết bị bổ sung (REQ-35), cấu hình mạng IT (REQ-37), nội quy chấm công (REQ-36), bù công (REQ-13), xử lý sự cố (REQ-39), nghỉ phép rút gọn (REQ-12), xuất Excel bảng công (REQ-15).
6. Mốc kiểm tra: **12:00 T5 12/11** — Passkey chưa ký được trên cả iPhone lẫn Android → dừng tính năng mới, dồn sức xử lý Passkey (máy lỗi dùng ngoại lệ thiết bị). **Tối T6 13/11** — chưa cho dùng thử được → dời dùng thử sang sáng T2 16/11, cắt ngay bước 1–2. **Tối T7 14/11** — Phase 1 chưa xong → Phase 2 dời sang T2, cắt bước 3–4.

**Ước lượng chi tiết Phase 1**

| Hạng mục | Chi tiết | Phiên | Mức | Vibecode |
|---|---|---|---|---|
| REQ-04 | Đăng ký Passkey, HR duyệt thiết bị, ngoại lệ thiết bị | 3–4 | B | 75% |
| REQ-05 | Chấm vào/ra ký challenge, chặn bấm trùng | 1–2 | B | 75% |
| REQ-06 | Lấy đúng IP thật, danh sách IP văn phòng | 1–2 | B | 75% |
| REQ-10 | Động cơ tính công (Phụ lục A.1–A.2) | 2 | B | 75% |
| REQ-11 | Lịch làm việc, seed ngày lễ | 1 | A | 95% |
| REQ-18 | ① Lời chúc sáng / tạm biệt | 1 | A | 95% |
| REQ-20 | ② Điểm dư công (> 10 phút, bậc thang, trần) | 1–2 | B | 75% |
| REQ-19 | ③ Hộp điểm ngẫu nhiên, điểm treo | 1–2 | B | 75% |
| REQ-21 | ④a Chuỗi đúng giờ + mốc thưởng | 2 | B | 75% |
| REQ-22 | ④b Hạng chuyên cần tháng (tạm tính + chốt tháng) | 1–2 | B | 75% |
| REQ-23 (rút gọn) | Ví: số dư, lịch sử | 1 | B | 75% |
| Thử trên máy thật, sửa, deploy | ~30% | 5–6 | | |
| **Phase 1** | | **20–27 phiên** (T5–T7, ≈ 7–9 phiên/ngày) | | **65%** (77,2% − 5 hạn gấp − 5 còn ≥ 3 câu hỏi mở) |
| **Toàn bộ phạm vi** | | **~65–95 phiên** | | **75%** |

> Ghi chú về con số 65%: giảm so với v0.5 vì Phase 1 có thêm hai hạng mục mức B (công thức điểm) — nghĩa là Supporter cần rà công thức điểm kỹ hơn, **không** có nghĩa là khó làm hơn về mặt kỹ thuật.

**Mức tự tin:** Trung bình cho Phase 0–1; Thấp cho cả tuần — cam kết 42–59 phiên so với năng lực ~42 phiên, **gần như chắc chắn phải dùng đường cắt bước 1**, có thể cả bước 2.

> ⚠️ Đây là ước tính sơ bộ của AI để tham khảo. Con số thực tế có thể thay đổi sau khi Technical Supporter đánh giá.

**Phương án đội phát triển:** toàn bộ ~95–145 man-days — không vừa hạn 1 tuần, nên giữ cách người yêu cầu tự vibecode và cắt phạm vi như trên.

- **Phân công:** **người yêu cầu tự thực hiện** cùng AI mọi hạng mục; Technical Supporter thẩm định nhanh (Q-16), rà Passkey, IP thật và **công thức điểm (Phụ lục A.4–A.7)** trước khi cho dùng thử 13/11; IT xác nhận IP tĩnh (IPv4/IPv6) và VPN công ty (Q-17) trước sáng 12/11; HR duyệt thiết bị cho người dùng thử chiều 13/11 và duyệt luật điểm (Phụ lục A) trước khi cho dùng thử; HR duyệt điều khoản dữ liệu ảnh trước 15/11; quầy Solace xác nhận danh mục trước 17/11.
- **Cách nâng khả năng:** (1) dùng thư viện WebAuthn có sẵn (SimpleWebAuthn) (+2–3%); (2) chốt Q-02, Q-06 trước 16/11 (+5%); (3) HR duyệt luật điểm Phụ lục A nguyên trạng, không đổi giữa chừng (giảm sửa lại).

### 1.6 Lưu ý công nghệ để kịp hạn

| # | Lưu ý | Vì sao | Làm khi nào |
|---|---|---|---|
| T-01 | **Không thêm công nghệ ngoài stack chuẩn**: Next.js + Prisma + PostgreSQL + Fado SSO (skill `init-project`), deploy Coolify | Mỗi công nghệ mới tốn thời gian học và cấu hình | Phase 0 |
| T-02 | **Deploy khung lên Coolify ngay Phase 0** và mở một trang "IP của tôi" từ Wi-Fi văn phòng (cả IPv4 và IPv6) | Lấy IP thật sau reverse proxy là rủi ro số 1 của Phase 1 — chỉ kiểm được trên bản thật | Tối 11/11 – sáng 12/11 |
| T-03 | Chỉ tin header IP do proxy của Coolify gắn, không tin header do trình duyệt gửi | Nếu không, ai cũng giả được IP văn phòng | Phase 1 |
| T-04 | **Múi giờ**: lưu thời gian chuẩn UTC, mọi phép tính công theo giờ Việt Nam (Asia/Ho_Chi_Minh) | Server thường chạy UTC → lệch 7 tiếng, sai đúng giờ / đi muộn | Phase 1 |
| T-05 | **Tên miền chính thức: attendance.fadoai.com** (chốt v0.9), không đổi | Passkey gắn với tên miền; đổi tên miền là mọi người phải đăng ký lại thiết bị | **Trước sáng 12/11** |
| T-06 | Không cần job chạy theo lịch ở Phase 1: **điểm treo được cộng ngay lúc chấm ra nếu đủ công**; trạng thái ngày tính khi xem | Bớt một thành phần dễ hỏng (cron) | Phase 1 |
| T-07 | Chặn bấm trùng: mỗi người chỉ một lần chấm vào / một lượt quay điểm mỗi ngày (ràng buộc duy nhất trong database) | Bấm 2 lần = quay điểm 2 lần | Phase 1 |
| T-08 | Số ngẫu nhiên sinh ở server; ví điểm là bảng giao dịch, trừ điểm khi đổi quà trong một transaction | Chống sửa điểm từ trình duyệt, chống đổi trùng | Phase 1, 4 |
| T-09 | Selfie chụp bằng ô chọn ảnh mở thẳng camera trước của điện thoại, nén còn ~200 KB trước khi gửi; lưu trên storage công ty (skill `minio-storage-integration`) | Ổn định trên iPhone/Android hơn tự điều khiển camera; nhẹ, nhanh | Phase 2 |
| T-10 | Passkey dùng thư viện SimpleWebAuthn; thử trên ít nhất 1 iPhone + 1 Android **trước** khi bật bắt buộc | iOS và Android khác nhau về passkey đồng bộ | Phase 1 — sáng 12/11 |
| T-11 | PWA tối giản (manifest + icon), **không** làm chế độ offline cho chấm công | Chấm công bắt buộc online; offline cache dễ gây lỗi khó đoán | Phase 0 |
| T-12 | Gửi Telegram **chạy nền sau khi chấm xong**, chờ tối đa 3 giây, lỗi thì bỏ qua và ghi log; mã bot để trong biến môi trường; webhook kiểm mã bí mật | Telegram chậm hoặc bị chặn không được làm hỏng chấm công | Phase 2 (mở rộng) |
| T-13 | Khóa thiết bị bổ sung tạo bằng WebCrypto (khóa ECDSA **không xuất ra được**), lưu trong IndexedDB; đăng ký khóa công khai cùng Passkey; ghi lại cờ "Passkey đồng bộ" của WebAuthn để phân tích bất thường. **Trên iPhone bắt buộc cài app lên màn hình chính**, nếu không Safari có thể xóa bộ nhớ sau 7 ngày | Chặn Passkey đồng bộ sang máy tính điều khiển từ xa (L-03) | Phase 2 |

### 1.7 Đánh giá Telegram bot (bổ sung v0.7)

**Kết luận ngắn:** Telegram bot **phù hợp làm kênh thông báo** (biên nhận, lời chúc, chúc mừng, nhắc nhở, báo việc cần duyệt), **không phù hợp làm kênh chấm công**. Chấm công vẫn chỉ qua website PWA + Passkey + Wi-Fi văn phòng.

**Vì sao không chấm công qua Telegram:**

| Tiêu chí chống gian lận (kiến trúc đã chốt) | Chấm qua bot (gõ lệnh / bấm nút / gửi vị trí) | Chấm qua Telegram Mini App (web mở trong Telegram) | Website PWA (đã chọn) |
|---|---|---|---|
| Server thấy IP Wi-Fi văn phòng | ❌ Tin nhắn đi qua máy chủ Telegram, server chỉ thấy IP của Telegram | ✅ Có | ✅ Có |
| Mở khóa vân tay/FaceID ký challenge (Passkey) | ❌ Không có | ❌ Trình duyệt nhúng trong Telegram không hỗ trợ Passkey ổn định trên iPhone/Android [Chưa xác nhận — Supporter thử] | ✅ Có |
| Gắn đúng 1 thiết bị | ❌ Một tài khoản Telegram đăng nhập được trên nhiều máy (điện thoại, máy tính, web) → ai mở Telegram trên máy tính của bạn là chấm thay được | ❌ Như bên trái | ✅ Passkey gắn thiết bị, HR duyệt |
| Vị trí | ❌ Vị trí gửi qua Telegram dễ giả | — | Chỉ dùng IP |
| **Kết luận** | **Không dùng** | **Không dùng** | **Giữ nguyên** |

**Những gì nên đưa lên Telegram:**

| Việc | Vì sao hợp | REQ | Phase |
|---|---|---|---|
| **Biên nhận + lời chúc khi chấm vào/ra**: "☀️ Chào buổi sáng Thuận! ✅ Chấm vào 08:21 · 🎁 +6 điểm (treo) · 🔥 Chuỗi 8 ngày" / "👋 Hẹn mai gặp lại! Ra 17:45 · Làm 8h15 · ⏱ Dư công +2 điểm" | Vui hơn, và là **lớp chống gian lận miễn phí**: ai chấm thay bạn thì Telegram của bạn báo ngay, kèm nút "Không phải tôi" | REQ-30 | 2 (mở rộng) |
| **Chúc mừng thành tích**: đạt mốc chuỗi 5/10/15/20, trúng Jackpot, lên hạng tháng, nhận điểm hạng | Khoảnh khắc "wow" đến đúng lúc, không cần mở app | REQ-31 | 2 (mở rộng) |
| **Báo việc cần làm cho HR / quầy Solace**: thiết bị chờ duyệt, đơn chờ duyệt, phiếu đổi quà mới; kèm nút **mở app** | HR không phải canh app; **duyệt vẫn làm trong app** (không duyệt trong chat để tránh mất tài khoản Telegram là mất quyền duyệt) | REQ-33 | 3 (mở rộng) |
| **Nhắc nhở**: quên chấm ra (19:30, trước khi khóa 20:00), chuỗi sắp đạt mốc, điểm sắp hết hạn | Giảm đơn bù công; cần tác vụ chạy theo giờ nên để sau hạn | REQ-32 | Sau hạn |
| **Vinh danh trên nhóm Telegram công ty**: Jackpot, chuỗi 20 ngày, hạng Kim cương tháng | Ghi nhận công khai tạo không khí; **chỉ tin tích cực, nhân viên tự chọn tham gia**, không bao giờ đăng đi muộn / vắng | REQ-34 | Sau hạn |

**Không đưa lên Telegram:** chấm công, selfie, bảng công, lý do nghỉ (ví dụ ốm), IP/vị trí, nút duyệt đơn. Tin nhắn Telegram nằm trên máy chủ nước ngoài, nên chỉ gửi **thông tin tối thiểu** (tên gọi, giờ, điểm, chuỗi) và chỉ gửi cho người **đã tự liên kết** (đồng ý).

**Liên kết tài khoản (REQ-29):** trong app bấm "Kết nối Telegram" → mở bot bằng đường link có mã dùng một lần (hết hạn 10 phút) → bot ghi nhận. Hủy liên kết bất cứ lúc nào, trong app hoặc gõ /stop trong bot. Không liên kết thì vẫn dùng app đầy đủ.

**Rủi ro và điều kiện:**
- **Truy cập Telegram ở Việt Nam:** từng bị chặn từ 25/5 đến 10/7/2025, hiện đã truy cập bình thường. IT cần kiểm tra từ **Wi-Fi văn phòng** và từ **máy chủ Coolify** (máy chủ phải gọi được api.telegram.org) — Q-19. Nếu bị chặn lại: thông báo vẫn có trong app; kênh dự phòng là **thông báo đẩy của PWA (Web Push)**, đổi kênh không phải sửa nghiệp vụ.
- **Không được để Telegram làm chậm hoặc làm hỏng chấm công:** gửi tin chạy nền sau khi chấm xong, lỗi thì bỏ qua và ghi log (T-12).
- **Nhân viên có dùng Telegram không** (Q-18): nếu phần lớn dùng Zalo thì Telegram chỉ có ích cho một phần người dùng; Zalo OA/ZNS có phí và cần đăng ký tài khoản doanh nghiệp, không kịp trong tuần này.

### 1.8 Chống "ngồi nhà vẫn chấm công" (bổ sung v0.8)

**Nguyên tắc:** một web app **không thể chặn 100%** việc chấm từ xa — nhưng có thể làm cho việc gian lận **khó, tốn công, dễ bị phát hiện và có hậu quả rõ ràng**. Mỗi lớp dưới đây chặn một kiểu lách; lớp sau bù cho chỗ hở của lớp trước.

**Các lớp đã có trong thiết kế:**

| Lớp | Chặn được | Phase |
|---|---|---|
| Wi-Fi văn phòng (IP public của công ty) | Chấm từ nhà, quán cà phê, 4G | 1 |
| Passkey: mở khóa vân tay/FaceID, máy ký challenge của server | Mượn tài khoản SSO của người khác để chấm; chụp màn hình, gửi link | 1 |
| HR duyệt thiết bị, mỗi người 1 thiết bị | Một người chấm cho nhiều tài khoản trên cùng máy | 1 |
| Biên nhận Telegram + nút "Không phải tôi" | Bị người khác chấm thay mà mình không biết | 2 (mở rộng) |
| Selfie mỗi sáng, HR xem khi có nghi ngờ | Người thật không có mặt (nền ảnh không phải văn phòng, ảnh lặp lại) | 2 |

**Các cách lách còn lại và cách chặn:**

| # | Cách lách từ nhà | Vì sao lọt qua các lớp trên | Cách chặn | Ai làm | Khi nào |
|---|---|---|---|---|---|
| L-01 | Bật **VPN công ty** ở nhà → Internet đi ra bằng IP văn phòng | Server thấy IP văn phòng | IT cấu hình VPN **chỉ đi vào mạng nội bộ** (split tunnel) hoặc đi ra Internet bằng một **IP khác** IP văn phòng; IP đó đưa vào danh sách chặn (REQ-06) | IT (REQ-37) | Trước 13/11 |
| L-02 | Để một **máy tính ở văn phòng** chạy phần mềm proxy/VPN cá nhân (Tailscale, WireGuard, Wi-Fi chia sẻ qua phần mềm…) → điện thoại ở nhà đi ra Internet qua máy đó | Server thấy IP văn phòng; Passkey vẫn là vân tay thật trên điện thoại thật | IT chặn phần mềm VPN/proxy cá nhân và chặn "exit node" trên mạng văn phòng; **tách Wi-Fi nhân viên khỏi mạng máy bàn**; quy định máy bàn không được làm trạm trung chuyển | IT (REQ-37) | Trước 16/11 |
| L-03 | **Điều khiển từ xa máy tính ở văn phòng** (TeamViewer, AnyDesk, Chrome Remote Desktop) rồi chấm trên máy đó, dùng Passkey được đồng bộ qua iCloud/Google sang máy tính, mở khóa bằng mật khẩu máy | Passkey trên iPhone/Android **tự đồng bộ** sang máy khác cùng tài khoản Apple/Google, và cho mở khóa bằng mật khẩu thay vì vân tay | **Khóa thiết bị bổ sung (REQ-35):** lúc đăng ký, trình duyệt trên điện thoại tạo thêm một khóa riêng **không bao giờ rời khỏi trình duyệt đó** (không đồng bộ); mỗi lần chấm phải ký bằng **cả Passkey lẫn khóa này** → máy tính khác không có khóa này thì bị từ chối | Người thực hiện | Phase 2 (CN 15/11, trước khi cả công ty dùng 16/11) |
| L-04 | **Để quên điện thoại ở văn phòng** cho đồng nghiệp biết mật khẩu máy chấm hộ, hoặc điều khiển từ xa chính điện thoại đó (Android) | Đúng thiết bị, đúng mạng; Passkey chấp nhận mật khẩu máy thay vì vân tay | Selfie mỗi sáng (khuôn mặt + nền); HR kiểm ngẫu nhiên; QR ở cửa (sau hạn) buộc người cầm máy phải đứng trước màn hình QR; nội quy có chế tài | HR (REQ-36), Phase 2, sau hạn | 15/11 → sau hạn |
| L-05 | Sóng Wi-Fi văn phòng lọt ra ngoài (hành lang, quán bên dưới, bãi xe) | Đúng mạng văn phòng | Chấp nhận rủi ro (vẫn phải ở sát văn phòng); IT giảm công suất phát hoặc đặt mật khẩu Wi-Fi riêng cho nhân viên, đổi định kỳ | IT (REQ-37) | Khi tiện |
| L-06 | Gửi ảnh/quay màn hình QR cho người ở xa (khi đã có QR) | — | QR chỉ hợp lệ khi đi kèm IP văn phòng + Passkey + khóa thiết bị, nên ảnh QR một mình vô dụng | Đã có trong thiết kế | Sau hạn |

**Lớp cuối cùng — nội quy và hậu quả (REQ-36):** công nghệ chỉ làm gian lận khó hơn; điều làm người ta **không muốn** gian lận là quy định rõ ràng. HR ban hành quy định chấm công trước khi cả công ty dùng (16/11): chấm công hộ / chấm từ xa / dùng thủ thuật mạng là vi phạm nội quy lao động; ngày bị xác định gian lận → hủy công ngày đó, **thu hồi toàn bộ điểm** của ngày đó, đứt chuỗi, không xét hạng tháng; tái phạm xử lý theo nội quy. Nhân viên xác nhận đã đọc khi đăng ký thiết bị (cùng lúc đồng ý điều khoản dữ liệu).

**Mức an toàn đạt được trong hạn 1 tuần:** từ 16/11, muốn chấm từ nhà phải **chủ động** làm một trong hai việc: (1) để điện thoại ở văn phòng cho người khác chấm (L-04 — bị selfie và nội quy chặn), hoặc (2) dựng trạm trung chuyển mạng ở văn phòng (L-02 — bị IT chặn). Cả hai đều cần đồng phạm hoặc kỹ thuật, và để lại dấu vết cho HR kiểm tra.

---

## 2. Yêu cầu được lập tài liệu theo phiên bản

### 2.1 Quy tắc phiên bản

0.x Draft · 1.0 Verified (Technical Supporter thẩm định, đầu vào của generate-docs) · 1.1, 1.2… bổ sung / thay đổi sau Verified · 2.0 đổi phạm vi lớn. Trạng thái REQ: Đề xuất · Đã thống nhất · Thay đổi · Hoãn · Bỏ (giữ ID).

### 2.2 Theo dõi yêu cầu

| REQ | Có từ phiên bản | Đổi ở phiên bản | Trạng thái | Đặc tả trong BRD |
|---|---|---|---|---|
| REQ-01 | 0.1 | — | Đã thống nhất | UC-001 · FR-001, FR-002 · NFR-004 |
| REQ-02 | 0.1 | 0.9 | Đã thống nhất | UC-001, UC-002, UC-010, UC-015, UC-016 · FR-002, FR-006, FR-026 · NFR-002 |
| REQ-03 | 0.1 | — | Đã thống nhất | UC-001 · FR-003 · NFR-007 |
| REQ-04 | 0.1 | 0.5 | Đã thống nhất | UC-002 · FR-005, FR-006, FR-007 · NFR-002, NFR-007 |
| REQ-05 | 0.1 | 0.5 | Đã thống nhất | UC-003, UC-004 · FR-008, FR-009 · NFR-001, NFR-005, NFR-006 |
| REQ-06 | 0.1 | 0.8 | Đã thống nhất | UC-003, UC-004, UC-008 · FR-010 · NFR-002 |
| REQ-07 | 0.1 | 0.4 | Đã thống nhất | UC-021 · FR-044 |
| REQ-08 | 0.1 | — | Đã thống nhất | UC-002, UC-003, UC-013 · FR-024, FR-022, FR-023 · NFR-008 |
| REQ-09 | 0.1 | — | Đã thống nhất | UC-021 · FR-045 |
| REQ-10 | 0.1 | — | Đã thống nhất | UC-005 · FR-011 |
| REQ-11 | 0.1 | — | Đã thống nhất | UC-008 · FR-012 |
| REQ-12 | 0.1 | 0.9 | Đã thống nhất | UC-010, UC-015, UC-016, UC-024 · FR-026, FR-033, FR-049 |
| REQ-13 | 0.1 | — | Đã thống nhất | UC-010, UC-015, UC-016 · FR-025, FR-026 |
| REQ-14 | 0.1 | — | Đã thống nhất | UC-010, UC-015, UC-016 · FR-026, FR-034 |
| REQ-15 | 0.1 | 0.9 | Đã thống nhất | UC-001, UC-017 · FR-002, FR-035, FR-036, FR-037 |
| REQ-16 | 0.1 | — | Đã thống nhất | UC-019 · FR-042 |
| REQ-17 | 0.1 | — | Đã thống nhất | UC-009 · FR-004 · NFR-002 |
| REQ-18 | 0.1 | — | Đã thống nhất | UC-003, UC-004, UC-008 · FR-013 · NFR-006 |
| REQ-19 | 0.1 | — | Đã thống nhất | UC-003 · FR-014 |
| REQ-20 | 0.1 | 0.6 | Đã thống nhất | UC-004 · FR-015 |
| REQ-21 | 0.1 | — | Đã thống nhất | UC-005, UC-007 · FR-016 |
| REQ-22 | 0.1 | 0.6 | Đã thống nhất | UC-005, UC-006, UC-007 · FR-017, FR-018 |
| REQ-23 | 0.1 | — | Đã thống nhất | UC-007, UC-024 · FR-019, FR-050 · NFR-005 |
| REQ-24 | 0.1 | 0.9 | Đã thống nhất | UC-008, UC-020 · FR-020, FR-043 |
| REQ-25 | 0.1 | — | Đã thống nhất | UC-018 · FR-039 |
| REQ-26 | 0.1 | — | Đã thống nhất | UC-018 · FR-040 · NFR-005 |
| REQ-27 | 0.1 | — | Đã thống nhất | UC-018 · FR-041 |
| REQ-28 | 0.4 | 1.1 | **Bỏ** (16/11/2026) | ~~UC-011 · FR-027~~ |
| REQ-29 | 0.7 | — | Đã thống nhất | UC-014 · FR-030 · NFR-008 |
| REQ-30 | 0.7 | — | Đã thống nhất | UC-014 · FR-031 |
| REQ-31 | 0.7 | — | Đã thống nhất | UC-014 · FR-032 |
| REQ-32 | 0.7 | — | Đã thống nhất | UC-022 · FR-046 |
| REQ-33 | 0.7 | — | Đã thống nhất | UC-014 · FR-038 |
| REQ-34 | 0.7 | — | Đã thống nhất | UC-022 · FR-047 |
| REQ-35 | 0.8 | — | Đã thống nhất | UC-002 · FR-021 · NFR-002, NFR-007 |
| REQ-36 | 0.8 | — | Đã thống nhất | UC-002 · FR-024 · NFR-008 |
| REQ-37 | 0.8 | 0.9 | Đã thống nhất | UC-003, UC-004, UC-008 · FR-010 · NFR-002 |
| REQ-38 | 0.9 | — | Đã thống nhất | UC-023 · FR-048 |
| REQ-39 | 0.9 | — | Đã thống nhất | UC-012 · FR-028, FR-029 · NFR-003 |

### 2.3 Giả định và câu hỏi còn mở

| ID          | Nội dung                                                                                                                                                                                       | Loại     | Liên quan          | Người trả lời / xác nhận | Chặn Phase 1?                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------ | ------------------------ | ------------------------------- |
| A-01 | Tên sản phẩm tạm "Fado Attendance" | Đã chốt (v0.9) | — | Người yêu cầu | — |
| A-02        | Các chỉ số mục tiêu BO-01, 02, 03, 05 là đề xuất                                                                                                                                               | Giả định | BO                 | Người yêu cầu, HR        | Không                           |
| A-03 | Ngân sách quà ~4–5 triệu đ/tháng (mô phỏng Phụ lục A.8) | Đã chốt (v0.9) | REQ-27, BO-06 | Sponsor | — |
| A-04 | Có vai trò "Nhân viên quầy Solace" để xác nhận đổi quà | Đã chốt (v0.9) | REQ-01, 26 | Người yêu cầu | — |
| A-05        | QR đổi mỗi 30 giây, server chấp nhận mã của 30 giây hiện tại và 30 giây trước                                                                                                                  | Giả định | REQ-07             | Người yêu cầu, Supporter | Không                           |
| A-06 | Selfie lưu 60 ngày rồi tự xóa; chỉ HR xem | Đã chốt (v0.9) | REQ-08 | HR, pháp chế | — |
| A-07 | Cần bảng công tháng + xuất Excel như các hệ thống chấm công khác | Đã chốt (v0.9) | REQ-15 | HR | — |
| A-08 | Cần nhật ký thao tác không xóa được | Đã chốt (v0.9) | REQ-17 | Supporter | — |
| A-09 | Ví điểm theo sổ cái; điểm không chuyển nhượng, không đổi tiền | Đã chốt (v0.9) | REQ-23 | Người yêu cầu | — |
| A-10 | Điểm ngẫu nhiên chỉ quay khi chấm vào (PA A) | Đã chốt (v0.9) | REQ-19 | Người yêu cầu | — |
| A-11 | Mọi nhân viên có điện thoại có vân tay/FaceID, iOS ≥ 16.4 hoặc Android ≥ 9 | Đã chốt (v0.9) | REQ-03, 04 | Người yêu cầu | — |
| A-32 | ~~Chỉ HR được chấm hộ; quy tắc điểm khi chấm hộ theo Phụ lục A.11~~ — không ai được chấm hộ (v1.1) | Bỏ (v1.1) | REQ-28 | Người yêu cầu, HR | — |
| A-33 | Năng lực thực hiện ~6 phiên vibecode/ngày, kể cả cuối tuần | Giả định | §1.5 | Người yêu cầu | Không |
| A-34 | Tháng đầu (11/2026) xét hạng chuyên cần khi có ≥ 8 ngày phải đi làm (thay vì 10) | Đã chốt (v0.9) | REQ-22 | Người yêu cầu, HR | — |
| A-35 | Telegram chỉ gửi cho người tự liên kết, chỉ thông tin tối thiểu (tên gọi, giờ, điểm, chuỗi) | Giả định | REQ-29–34 | Người yêu cầu, HR | Không |
| A-36 | Nhắc quên chấm ra lúc 19:30 | Giả định | REQ-32 | Người yêu cầu | Không |
| A-37 | Nửa ngày: < 240 phút làm thực = 0 công; ngày nghỉ phép nửa ngày giữ chuỗi, không quay hộp điểm, không tính dư công | Giả định | REQ-10, 19–21 | Người yêu cầu, HR | Không |
| A-38 | Giữ máy chấm công cũ làm dự phòng thêm 2 tuần sau 18/11 | Giả định | REQ-39 | Người yêu cầu | Không |
| A-39 | Giá trị giới hạn cứng ở Phụ lục A.12 do BA đề xuất | Giả định | REQ-24 | Người yêu cầu | Không |
| A-12 → A-30 | Các con số điểm trong Phụ lục A **chốt làm mặc định (v0.9)**, cấu hình được trong giới hạn cứng A.12; khung giờ A.1–A.2 đã chốt v0.3 | Đã chốt (v0.9) | REQ-10, 19–27 | Người yêu cầu | — |
| Q-01 | ~~Mốc "đúng giờ"?~~ **Đã chốt (v0.3, theo mặc định):** đúng giờ = chấm vào **≤ 09:00**. Vào sau 09:00 = Đi muộn: vẫn tính công theo giờ thực (đủ 8 tiếng thì đủ công), không được quay điểm, đứt chuỗi; phạt/trừ lương (nếu có) do HR xử lý theo quy chế, ngoài hệ thống | Đã chốt | REQ-10, 19, 21, 22 | Người yêu cầu | — |
| Q-02 | ~~Ai duyệt đơn?~~ **Đã chốt (v0.9):** HR **hoặc** quản lý trực tiếp của nhân viên (một trong hai). Trong hạn chỉ HR duyệt; quản lý duyệt khi có REQ-38 (sau hạn) | Đã chốt | REQ-12–14, 38 | Người yêu cầu | — |
| Q-03 | Ngân sách ~4–5 triệu đ/tháng, cấu hình được; công ty thanh toán cho Solace theo báo cáo tháng (**đã chốt v0.9**). **Còn:** ai đứng quầy xác nhận đổi quà, quầy mở giờ nào? | Câu hỏi | REQ-25–27 | Người yêu cầu | Không (chặn Phase 4 — 17/11) |
| Q-04 | HR đang chấm công bằng **máy chấm công, máy hay lỗi** (đã trả lời v0.9 → REQ-39). **Còn:** máy lỗi bao nhiêu lần/tháng, HR mất bao nhiêu giờ sửa tay, tỉ lệ đi muộn hiện nay (để đo BO) | Câu hỏi | PP-01–03, BO | HR | Không |
| Q-05 | ~~Người không có máy phù hợp chấm thế nào?~~ **Đã chốt (v0.4):** HR chấm hộ — quy tắc ở Phụ lục A.11, thành REQ-28. **Đổi (v1.1):** bỏ chấm hộ — người không chấm được tạo đơn bù công (REQ-13) | Đã chốt | REQ-04, 28 | Người yêu cầu | — |
| Q-06 | **Đã chốt một phần (v0.9):** có nghỉ nửa ngày; làm nửa ngày tính 0,5 công, nửa còn lại là phép (nếu có đơn) hoặc nghỉ (Phụ lục A.2). **Còn (sau hạn, cho số dư phép):** số ngày phép năm, các loại phép | Câu hỏi | REQ-10, 12 | HR | Không |
| Q-07 | ~~Quản lý phòng ban?~~ **Đã chốt (v0.9):** có, nhưng sau phần chấm công → REQ-38 sau hạn | Đã chốt | REQ-15, 38 | Người yêu cầu | — |
| Q-08 | ~~Mẫu Excel?~~ **Đã chốt (v0.9):** BA quyết — mẫu ở Phụ lục A.13 | Đã chốt | REQ-15 | Người yêu cầu | — |
| Q-09 | ~~Mốc go-live?~~ **Đã trả lời (v0.2):** hạn 1 tuần, 11/11 16:50 → 18/11 16:50, người yêu cầu tự thực hiện | Đã chốt | Kế hoạch | Người yêu cầu | — |
| Q-10 | ~~Mấy kiosk QR?~~ **Đã chốt (v0.4):** văn phòng 6 tầng; trước mắt **chỉ chấm qua website trên điện thoại**, kiosk QR (REQ-07) để sau hạn | Đã chốt | REQ-06, 07 | Người yêu cầu | — |
| Q-11 | ~~Chấm ngoài khung 07:30–20:00?~~ **Đã chốt (v0.3, theo mặc định):** **vẫn cho chấm**, ghi giờ thật, nhưng chỉ tính công trong khung 07:30–20:00; chấm ra sau 20:00 gắn cờ cho HR | Đã chốt | REQ-10, 16 | Người yêu cầu | — |
| Q-12 | ~~Đưa điểm ngẫu nhiên + chuỗi lên Phase 1?~~ **Đã trả lời (v0.2):** có — Phase 1 phải vừa chấm được vừa tạo hào hứng | Đã chốt | REQ-19, 21, 23 | Người yêu cầu | — |
| Q-16 | ~~Ai thẩm định?~~ **Đã chốt (v0.9):** Nguyễn Minh Thuận (kiêm Technical Supporter) | Đã chốt | Quy trình | Người yêu cầu | — |
| Q-17 | IP public tĩnh của văn phòng là gì (IPv4, có IPv6 không)? Công ty có VPN cho người làm từ xa không, và VPN đó đi ra Internet bằng IP văn phòng không? | Câu hỏi | REQ-06 | IT văn phòng | Có |
| Q-18 | ~~Fado dùng Telegram?~~ **Đã chốt (v0.9):** chủ yếu dùng Telegram → giữ Module G | Đã chốt | REQ-29–34 | Người yêu cầu | — |
| Q-19 | Từ Wi-Fi văn phòng (không VPN) và từ máy chủ Coolify có mở được Telegram / api.telegram.org không? | Câu hỏi | REQ-29–34 | IT văn phòng, Supporter | Không (chặn phần Telegram) |
| Q-20 | Vinh danh trên nhóm: những thành tích nào được đăng? Ai duyệt nội dung câu chúc? | Câu hỏi | REQ-34 | Người yêu cầu, HR | Không |
| Q-21 | IT chặn VPN/proxy cá nhân, "exit node", tách Wi-Fi nhân viên — **hoãn, xem xét sau (v0.9)**; rủi ro L-02 được chấp nhận tới khi làm | Hoãn | REQ-37 | IT văn phòng | Không |
| Q-22 | Bạn đang là Admin kiêm HR duy nhất: ai **duyệt thay** cho chính bạn (thiết bị, đơn, điều chỉnh công/điểm)? Đề xuất: một thành viên BOD hoặc một HR khác giữ vai trò duyệt; tới khi có, việc tự duyệt bị chặn, trừ "duyệt khẩn" có gắn cờ đỏ, ghi nhật ký và báo BOD qua Telegram | Câu hỏi | REQ-02 | Người yêu cầu | Có (trước 13/11 — để duyệt thiết bị của bạn) |
| Q-23 | Bảng công tháng 11: HR ghép thủ công dữ liệu máy chấm công cũ (trước ngày dùng app) với Excel của app (từ ngày dùng app), hay cần chức năng nhập dữ liệu từ máy cũ? Đề xuất: ghép thủ công, không làm chức năng nhập | Câu hỏi | REQ-15, 39 | Người yêu cầu, HR | Không |
| Q-13        | Có cần nhắc nhở (thông báo đẩy) khi quên chấm ra, chuỗi sắp đạt mốc, điểm sắp hết hạn không? Có cần bảng xếp hạng không (lưu ý: xếp hạng công khai có thể gây áp lực)?                         | Câu hỏi  | REQ-18, 21         | Người yêu cầu            | Không                           |
| Q-14 | ~~Dư công bù ngày thiếu?~~ **Đã chốt (v0.9):** dư công chỉ đổi điểm, không cộng dồn để bù ngày thiếu giờ | Đã chốt | REQ-20 | Người yêu cầu | — |
| Q-15 | ~~Trả thêm tiền khi thiếu điểm?~~ **Đã chốt (v0.9):** không | Đã chốt | REQ-26 | Người yêu cầu | — |

### 2.4 Lịch sử phiên bản

| Phiên bản | Ngày       | Người sửa           | Thay đổi                                            | Yêu cầu bị ảnh hưởng |
| --------- | ---------- | ------------------- | --------------------------------------------------- | -------------------- |
| 0.1       | 2026-11-11 | handle-requirements | Bản Draft đầu tiên từ yêu cầu thô của người yêu cầu | REQ-01 → REQ-27      |
| 0.2 | 2026-11-11 | handle-requirements | Hạn 1 tuần, người yêu cầu tự thực hiện → chia lại 6 phase theo ngày (0–5 + sau hạn); Phase 1 gộp chấm công + hào hứng (thêm REQ-19, 21, 23); bù công lên Phase 2; đổi quà Phase 4; GPS, số dư phép, so trùng selfie sang sau hạn; thêm đường cắt khi trễ; chuỗi tính lại khi đơn duyệt muộn; cập nhật ước lượng và % | Phase và ưu tiên cả 27 REQ; REQ-12, 16, 23 rút gọn trong hạn |
| 0.3 | 2026-11-11 | handle-requirements | Người yêu cầu đồng ý mặc định Q-01 (đúng giờ ≤ 09:00) và Q-11 (cho chấm ngoài khung, chỉ tính công 07:30–20:00) | REQ-10, 16, 19, 21, 22 |
| 0.4 | 2026-11-11 | handle-requirements | Q-05: HR chấm hộ → thêm REQ-28 + Phụ lục A.11. Q-10: 6 tầng, chỉ chấm qua website trên điện thoại → REQ-07 (QR) sang sau hạn. Theo lưu ý "coi chừng không kịp": Phase 1 chỉ dùng SSO + IP; Passkey sang Phase 2; bảng công sang Phase 3; hạng tháng, bất thường, cấu hình điểm sang sau hạn (hạng tháng ≤ 30/11); Phase 4 thành mục tiêu mở rộng; thêm năng lực giả định, mốc kiểm tra, §1.6 lưu ý công nghệ | REQ-04, 05, 06, 07, 15, 16, 17, 22, 24, 28 |
| 0.5 | 2026-11-11 | handle-requirements | Người yêu cầu chốt **Passkey ngay Phase 1** (vân tay/FaceID ký challenge, HR duyệt thiết bị): REQ-04, 05 về Phase 1, làm đầu tiên sáng 12/11; thêm "ngoại lệ thiết bị" làm dự phòng; Phase 2 còn selfie, bù công, chấm hộ; cuối tuần là vùng đệm; mốc kiểm tra 12:00 12/11; tên miền phải chốt trước 12/11; cam kết 36–50 phiên | REQ-04, 05 |
| 0.6 | 2026-11-11 | handle-requirements | Người yêu cầu chốt **Phase 1 = chấm công + Passkey + đủ 4 tiêu chí vui**: REQ-20 (dư công) và REQ-22 (hạng tháng) từ Phase 4 / sau hạn lên Phase 1; Phase 1 kéo tới T7 14/11 (dùng thử từ chiều 13/11); Phase 2 dời sang CN 15/11; hạng tháng tạm tính + chốt một lần đầu tháng 12; đường cắt không còn cắt phần vui; cam kết 39–55 phiên; Phase 1 65% | REQ-20, 22 — **người yêu cầu xác nhận v0.6 ngày 2026-11-11; giữ Phase 4 cho đổi quà; chuyển Technical Supporter thẩm định** |
| 0.7 | 2026-11-11 | handle-requirements | Bổ sung Module G — Telegram bot làm kênh thông báo (REQ-29 → REQ-34) + §1.7 đánh giá: không dùng Telegram để chấm công; biên nhận/lời chúc/thành tích là mở rộng Phase 2, báo HR là mở rộng Phase 3, nhắc nhở và vinh danh nhóm sau hạn; cam kết trong hạn không đổi (39–55 phiên); thêm Q-18 → Q-20, A-35, A-36, T-12 | REQ-29 → REQ-34 (mới) |
| 0.8 | 2026-11-11 | handle-requirements | Người yêu cầu chốt **Telegram chỉ là kênh thông báo**. Bổ sung §1.8 chống "ngồi nhà vẫn chấm" (6 cách lách L-01 → L-06); thêm REQ-35 khóa thiết bị bổ sung (Phase 2), REQ-36 nội quy chấm công (HR), REQ-37 cấu hình mạng (IT); T-13; Q-21; cam kết trong hạn 41–57 phiên | REQ-35 → REQ-37 (mới), REQ-06 — **người yêu cầu xác nhận v0.8 ngày 2026-11-11; chuyển Technical Supporter thẩm định** |
| 0.9 | 2026-11-12 | handle-requirements | Chốt 24 điểm mở: tên miền attendance.fadoai.com; Nguyễn Minh Thuận kiêm Technical Supporter, đầu mối HR, đại diện quyết định của BOD; luật điểm cấu hình được + **giới hạn cứng** (A.12); nửa ngày = 0,5 công (A.2); người duyệt đơn = HR hoặc quản lý (quản lý sau hạn, REQ-38); mẫu Excel (A.13); máy chấm công cũ hay lỗi → REQ-39 xử lý sự cố (A.14); Telegram là kênh chính; chặn proxy/tách Wi-Fi hoãn; thêm Q-22, Q-23, A-37 → A-39 | REQ-02, 12, 15, 24, 37 (đổi); REQ-38, 39 (mới) |
| 1.0 | 2026-11-12 | Nguyễn Minh Thuận (Technical Supporter) | **Verified** — thẩm định v0.9, chuyển thành v1.0, đầu vào của generate-docs | REQ-01 → REQ-39 (Đã thống nhất) |
| 1.1 | 2026-11-16 | Nguyễn Minh Thuận (Người yêu cầu, Technical Supporter) | Thay đổi **Lớn** (§3.3): **bỏ HR chấm hộ** — REQ-28 Bỏ, A.11 và A-32 Bỏ, bỏ danh sách "không có máy phù hợp", ký hiệu CH và cột "số lần chấm hộ". Nhân viên tự chấm; quên / hỏng máy → đơn bù công (REQ-13). Phân tích tác động ở `TRACEABILITY.md` §3 | REQ-13, REQ-15, REQ-28 |

---

## 3. Quan hệ hợp tác giữa tổ chức thụ hưởng và dự án

> Dùng giá trị mặc định chuẩn nội bộ, gắn [Giả định A-31] cho tới khi người yêu cầu đồng ý.

### 3.1 Các bên và đầu mối

| Vai trò                       | Họ tên            | Trách nhiệm chính                             | Quyền quyết định                    |
| ----------------------------- | ----------------- | --------------------------------------------- | ----------------------------------- |
| Người yêu cầu (Product Owner) kiêm người thực hiện | Nguyen Minh Thuan | Nghiệp vụ, dữ liệu mẫu, **tự vibecode**, deploy, thử, nghiệm thu | Nghiệp vụ, ưu tiên, cắt phạm vi khi trễ |
| Đại diện HR | Nguyễn Minh Thuận (kiêm, v0.9) | Quy chế công, phép, luật điểm, duyệt thiết bị | Quy tắc tính công, xử lý vi phạm |
| Technical Supporter | Nguyễn Minh Thuận (kiêm, v0.9) | Thẩm định, rà kỹ thuật, bảo mật | Kỹ thuật, bảo mật, phát hành |
| Người duyệt / Sponsor | BOD — hiện ủy quyền quyết định cho Nguyễn Minh Thuận (v0.9) | Phê duyệt phạm vi, ngân sách quà | Charter, ngân sách, nghiệm thu cuối |
| IT văn phòng                  | [Chưa xác nhận]   | IP tĩnh, Wi-Fi, dải VPN, kiosk                | Hạ tầng mạng văn phòng              |

> Lưu ý v0.9: Nguyễn Minh Thuận đang kiêm người yêu cầu, người thực hiện, Technical Supporter, đầu mối HR và đại diện quyết định của BOD. Để giữ nguyên tắc REQ-02 (không tự duyệt) và có "hai con mắt" cho phần bảo mật, nên có **một người thứ hai** (BOD hoặc HR khác) giữ quyền duyệt thay (Q-22) và xem lại Passkey/IP trước khi cả công ty dùng 16/11.

### 3.2 Kênh thông tin liên lạc

| Kênh                 | Dùng cho                       | Tần suất / thời gian phản hồi  |
| -------------------- | ------------------------------ | ------------------------------ |
| Nhóm chat dự án | Hỏi đáp, báo lỗi, xác nhận nhỏ | Phản hồi trong 2–4 giờ suốt tuần dự án |
| Demo bản chạy thử | Xem kết quả phase, chốt thay đổi | Cuối mỗi phase (gần như mỗi tối 12/11 → 18/11) |
| Tài liệu `docs/`     | Proposal, BRD, quyết định      | Cập nhật sau mỗi thay đổi      |

### 3.3 Cách nêu yêu cầu và thay đổi yêu cầu

| Loại | Ví dụ                                                                    | Cách xử lý                                           | Ai duyệt                           |
| ---- | ------------------------------------------------------------------------ | ---------------------------------------------------- | ---------------------------------- |
| Nhỏ  | Đổi câu chúc, đổi màu, đổi giá một món                                   | Nói trong phiên vibecode, ghi BACKLOG                | Người yêu cầu                      |
| Vừa  | Đổi bậc điểm dư công, thêm loại phép                                     | Ghi CHANGELOG, cập nhật ma trận truy vết             | Người yêu cầu, báo Supporter       |
| Lớn  | Thêm nhận diện khuôn mặt, tích hợp phần mềm lương, mở cho chi nhánh khác | REQ mới, tăng phiên bản PROPOSAL, phân tích tác động | Supporter thẩm định, Sponsor duyệt |

### 3.4 Cách chuyển giao và tiêu chí đánh giá

| Chuyển giao   | Hình thức                                                                      | Tiêu chí đánh giá                                                                 |
| ------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Mỗi chức năng | Bản chạy thử trên môi trường thử                                               | Đạt acceptance criteria trong BRD                                                 |
| Mỗi phase     | Bản phát hành trên Coolify + hướng dẫn ngắn cho nhân viên, HR, quầy Solace     | UAT đạt với từng vai trò, không còn lỗi mức Cao                                   |
| Phase 1 | Pilot từ chiều 13/11 với 5–10 nhân viên (iPhone + Android), song song cách chấm công cũ tới hạn 18/11 [Giả định A-31] | Lệch giờ công so với cách cũ ≤ 1%, lần chấm hợp lệ bị từ chối oan ≤ 2% |

### 3.5 Cách kiểm thử và thông báo lỗi

- **Ai thử, ở đâu, dữ liệu gì:** người yêu cầu + 1–2 người mỗi vai trò (Nhân viên trên cả iPhone và Android, HR, Admin, quầy Solace); thử tại văn phòng thật (cần IP và kiosk thật); dữ liệu thử, ảnh selfie thử bị xóa sau khi thử.
- **Báo lỗi gồm:** chức năng, các bước, mong đợi, thực tế, ảnh màn hình, vai trò và loại máy đang dùng. Mức lỗi Cao (không chấm được, tính sai công/điểm) xử lý trong 1 ngày; Trung bình 3 ngày; Thấp gom vào đợt sau.

### 3.6 Kết thúc từng giai đoạn (nghiệm thu)

| Giai đoạn      | Điều kiện kết thúc                                                                        | Người xác nhận               |
| -------------- | ----------------------------------------------------------------------------------------- | ---------------------------- |
| Proposal       | Verified                                                                                  | Supporter, người yêu cầu     |
| Agreement      | Charter, BRD phê duyệt                                                                    | Sponsor, Supporter           |
| Design         | Supporter xác nhận thiết kế                                                               | Supporter, người yêu cầu     |
| Implementation | Mọi FR P0 đạt acceptance criteria                                                         | Người yêu cầu                |
| Release        | UAT đạt, AS-BUILT xác nhận; HR đã thông báo luật điểm và điều khoản dữ liệu cho nhân viên | Người yêu cầu, HR, Supporter |

---

## 4. Thẩm định và xác nhận

- [x] Gate pháp lý Đạt
- [x] Mỗi REQ đạt tiêu chí chất lượng, có phương án và kết luận khả thi
- [x] Phạm vi Phase 1 và Ngoài phạm vi đã được người yêu cầu xác nhận
- [x] Phần 3 đã được hai bên đồng ý
- [x] Câu hỏi chặn Phase 1 (Q-17 — IT, trước 13/11; Q-01, Q-05, Q-10, Q-11, Q-16, A-11 đã chốt) đã có người và hạn trả lời (trước sáng 12/11)
- [x] Kế hoạch 1 tuần và đường cắt khi trễ (§1.5) đã được người yêu cầu và Supporter đồng ý

| Họ tên            | Vai trò             | Kết luận           | Ngày |
| ----------------- | ------------------- | ------------------ | ---- |
| Nguyễn Minh Thuận | Technical Supporter | **Verified** | 2026-11-12 |
| Nguyen Minh Thuan | Người yêu cầu | Đồng ý bản v1.0 | 2026-11-12 |

---

## Phụ lục A — Quy tắc tính công & kinh tế điểm đề xuất

> Toàn bộ phụ lục là **đề xuất của BA** [Giả định A-12 → A-30]. Mục tiêu thiết kế: (1) mỗi ngày có một chút bất ngờ, (2) phần thưởng lớn nhất dành cho **thói quen dài hạn**, không phải cho mẹo vặt, (3) mọi nguồn điểm đều có trần, (4) mọi số đều chỉnh được ở màn hình cấu hình (REQ-24).

### A.1 Khung giờ tính công

| Quy tắc             | Giá trị đề xuất                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ngày làm việc       | Thứ 2 – Thứ 6, trừ ngày lễ / nghỉ bù trong lịch (REQ-11); cộng ngày làm bù nếu có                                                                                        |
| Khung tính công     | 07:30 – 20:00. Chấm vào trước 07:30 hoặc ra sau 20:00 **vẫn ghi nhận giờ thật**, nhưng công chỉ tính trong khung; ra sau 20:00 bị gắn cờ cho HR (**đã chốt** Q-11) |
| Nghỉ trưa           | 12:00 – 13:00 luôn bị trừ nếu nằm trong khoảng vào – ra                                                                                                                  |
| Phút làm thực       | `min(ra, 20:00) − max(vào, 07:30) − phần trùng 12:00–13:00`                                                                                                              |
| Đủ công             | Phút làm thực ≥ 480 (8 tiếng)                                                                                                                                            |
| Khung vào linh hoạt | 07:30 – 09:00 (vào 08:00 → đủ lúc 17:00; vào 09:00 → đủ lúc 18:00)                                                                                                       |

### A.2 Phân loại ngày

| Trạng thái                | Điều kiện                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------- |
| **Đúng giờ** ✅           | Chấm vào hợp lệ ≤ 09:00 (**đã chốt** Q-01) **và** đủ công **và** chấm ra hợp lệ (không qua bù công) |
| Đi muộn                   | Chấm vào sau 09:00                                                                      |
| Thiếu công                | Phút làm thực < 480 (ghi số phút thiếu)                                                 |
| Thiếu chấm ra             | Có vào, không có ra tới 23:59 → nhắc tạo đơn bù công trong 3 ngày làm việc              |
| Vắng                      | Không chấm và không có đơn được duyệt                                                   |
| Nghỉ phép / Công tác / Lễ | Có đơn được duyệt / có trong lịch lễ                                                    |
| Nửa ngày | Phút làm thực ≥ 240 và < 480 → **0,5 công**; nửa còn lại là **Nghỉ phép nửa ngày** (nếu có đơn được duyệt) hoặc **Nghỉ không phép**. Dưới 240 phút → 0 công, ghi số phút cho HR [Giả định A-37] |

### A.3 Xác thực một lần chấm hợp lệ

Theo phase (v0.8): **Phase 1** — chữ ký Passkey hợp lệ từ thiết bị đã duyệt + IP văn phòng (IP văn phòng đã loại trừ VPN công ty, REQ-37) (người được HR bật "ngoại lệ thiết bị": phiên SSO + IP văn phòng, có gắn nhãn). **Từ Phase 2** — thêm chữ ký của **khóa thiết bị bổ sung** (REQ-35) + selfie (lần vào đầu ngày). Không có chấm hộ (bỏ v1.1) — không chấm được thì đơn bù công. **Sau hạn** — thêm QR còn hạn khi có kiosk. Thiếu một trong các điều kiện → không nhận; có điều kiện nhưng dính luật bất thường (REQ-16) → nhận, gắn cờ, **treo điểm** ngày đó.

### A.4 Chuỗi đúng giờ (REQ-21)

| Tình huống                                                          | Chuỗi                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------ |
| Ngày **Đúng giờ**                                                   | +1                                                     |
| Thứ 7, Chủ nhật, ngày lễ, nghỉ phép được duyệt, công tác được duyệt | **Giữ nguyên** (không cộng, không đứt)                 |
| Ngày nghỉ phép nửa ngày được duyệt, nửa còn lại làm ≥ 4 tiếng | **Giữ nguyên**; ngày đó không quay hộp điểm, không tính dư công [Giả định A-37] |
| Bù công được duyệt (quên chấm)                                      | Giữ nguyên, **tối đa 2 lần/tháng**; từ lần thứ 3 → đứt |
| Đi muộn, thiếu công, vắng, đơn bị từ chối                           | **Đứt** về 0                                           |

| Mốc (người yêu cầu đề xuất, BA giữ nguyên) | Điểm                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 5 ngày                                     | 50                                                                                                      |
| 10 ngày                                    | 100                                                                                                     |
| 15 ngày                                    | 200                                                                                                     |
| 20 ngày                                    | 300                                                                                                     |
| Sau 20 ngày                                | Chuỗi đếm tiếp (🔥 23, 🔥 41…), mốc **lặp theo chu kỳ 20 ngày**: 25 → 50, 30 → 100, 35 → 200, 40 → 300… |

Chuỗi **luôn được tính lại từ dữ liệu ngày công**, không lưu cứng: một ngày "Vắng" nếu sau đó có đơn bù công / nghỉ phép được duyệt thì chuỗi tự nối lại (và mốc thưởng được trả bù) — quan trọng vì đơn từ ra sau Phase 1.

Một chu kỳ 20 ngày đúng giờ liên tiếp = **650 điểm**. Thưởng tăng dần theo mốc (10 → 15 → 23 → 32 điểm/ngày) để người đang có chuỗi dài "tiếc" khi đứt — đây là động lực chính của thói quen.

> **Sửa 17/11/2026 (PO — thay đổi mức Vừa §3.3; BRD 1.6, quy tắc điểm v2 hiệu lực 18/11/2026):** chuỗi **bắt đầu khi đạt 3 ngày đúng giờ liên tiếp**; từ ngày thứ 3, **mỗi ngày +10**, thêm thưởng mốc 5 → 50, 10 → 100, 15 → 150, 20 → 200, lặp chu kỳ 20 ngày. Một vòng 20 ngày = 500 + 18 × 10 = **680 điểm** (gần 650 cũ). Lý do: thưởng đều tay mỗi ngày dễ hiểu hơn (kiểu streak mạng xã hội — 🔥 + số chuỗi cạnh tên), không phải chờ 5 ngày mới thấy điểm. Ngày trước 18/11 giữ cách tính cũ (không áp dụng ngược).

### A.5 Điểm ngẫu nhiên (REQ-19)

| Quy tắc      | Giá trị đề xuất                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Khi nào quay | Lần chấm **vào** hợp lệ đầu tiên trong ngày, **chỉ khi đúng giờ** (≤ 09:00). Đi muộn: vẫn có lời chúc, không có lượt quay |
| Ai quay      | Server sinh số ngẫu nhiên; ứng dụng chỉ chạy hiệu ứng mở hộp                                                              |
| Điểm treo    | Hiển thị ngay, nhưng **chỉ cộng vào ví khi ngày đó đủ công**; về sớm → mất ("Điểm treo hôm nay đã bay mất vì về sớm 😢")  |

| Hộp        | Khoảng điểm | Xác suất                                               |
| ---------- | ----------- | ------------------------------------------------------ |
| Thường     | 2 – 4       | 70%                                                    |
| Khá        | 5 – 8       | 25%                                                    |
| Hiếm ✨    | 10 – 15     | 4,5%                                                   |
| Jackpot 🎉 | 50          | 0,5% — tối đa 1 lần/người/tháng và 5 lần/công ty/tháng |

Kỳ vọng ≈ **4,5 điểm/ngày đúng giờ** (~95 điểm/tháng). **Trần: 150 điểm/người/tháng.**

### A.6 Điểm dư công (REQ-20)

Phút dư = phút làm thực − 480, chỉ trong ngày làm việc, chỉ khi chấm ra hợp lệ (ngày bù công không tính).

| Phút dư  | Điểm                         | Mỗi bậc thêm |
| -------- | ---------------------------- | ------------ |
| 0 – 10   | **0** (vùng đệm chống cheat) | —            |
| 11 – 30  | 2                            | +2           |
| 31 – 60  | 5                            | +3           |
| 61 – 90  | 8                            | +3           |
| 91 – 120 | 12                           | +4           |
| > 120    | 12 (**trần/ngày**)           | —            |

**Trần: 150 điểm/người/tháng.** Lý do thiết kế: (1) vùng đệm 10 phút khiến việc "nán lại vài phút" vô giá trị; (2) bậc 30 phút — ở lại 11 hay 29 phút cũng 2 điểm, nên không ai canh từng phút; (3) điểm mỗi bậc tăng dần để ghi nhận người thật sự ở lại làm; (4) trần 2 tiếng/ngày và khóa 20:00 để không khuyến khích làm quá sức; (5) giá trị rất nhỏ (12 điểm ≈ 1.200 đ) so với chuỗi — dư công là "ghi nhận", không phải nguồn thu chính.

### A.7 Hạng chuyên cần tháng (REQ-22)

Ngày phải đi làm = ngày làm việc của tháng − nghỉ phép duyệt − công tác duyệt. Tỉ lệ = ngày Đúng giờ / ngày phải đi làm.

**Cách chạy (v0.6, Phase 1):** trong tháng hiển thị **hạng tạm tính** và "còn thiếu bao nhiêu ngày để lên hạng"; điểm hạng **chỉ cộng một lần khi chốt tháng** (lần đầu: ngày làm việc đầu tiên của tháng 12/2026, tính cho tháng 11 từ ngày bắt đầu dùng app). Tháng 11/2026 chỉ có ~11 ngày dùng app (từ 13/11 hoặc 16/11), nên **tháng đầu hạ điều kiện "≥ 10 ngày phải đi làm" xuống "≥ 8 ngày"** [Giả định A-34].

| Hạng         | Điều kiện                       | Điểm khi chốt tháng |
| ------------ | ------------------------------- | ------------------- |
| 💎 Kim cương | 100%, không bù công, không vắng | 200                 |
| 🥇 Vàng      | ≥ 95%, ≤ 1 bù công, không vắng  | 120                 |
| 🥈 Bạc       | ≥ 85%, không vắng không phép    | 50                  |
| —            | Còn lại                         | 0                   |

Điều kiện chung: **≥ 10 ngày phải đi làm** trong tháng mới xét hạng (tránh nghỉ phép gần hết tháng mà vẫn đạt Kim cương). Ý nghĩa: chuỗi phạt rất nặng một lần trượt; hạng tháng "tha" 1 lần trượt (Vàng) để người lỡ đứt chuỗi đầu tháng vẫn còn mục tiêu.

> **Sửa 17/11/2026 (PO — BRD 1.6, quy tắc điểm v2, áp dụng từ lần chốt tháng 11/2026):** điều kiện cũ quá khó (một lần đi muộn mất Kim cương, một ngày vắng mất hạng cả tháng). Nay **chỉ xét tỉ lệ đúng giờ**: 💎 Kim cương ≥ 90% → 200 · 🥇 Vàng ≥ 80% → 120 · 🥈 Bạc ≥ 70% → 50; bỏ "không vắng" và giới hạn bù công (ngày vắng / bù công đã là ngày không Đúng giờ nên tự kéo tỉ lệ xuống). Ngày sự cố (·SC) không tính vào ngày phải đi làm (khớp A.14 "không mất điểm hạng"). Tháng 22 ngày: Kim cương ≥ 20 ngày, Vàng ≥ 18, Bạc ≥ 16. Vinh danh tháng (FR-051) = mọi người đạt Kim cương theo ngưỡng mới.

### A.8 Mô phỏng kinh tế điểm (hệ số 1 điểm ≈ 100 đ)

Tháng có 21 ngày phải đi làm:

| Nguồn      | Xuất sắc (21/21 đúng giờ)                                   | Tốt (18/21, chuỗi dài nhất 12)             | Trung bình (12/21, chuỗi 5)           |
| ---------- | ----------------------------------------------------------- | ------------------------------------------ | ------------------------------------- |
| Ngẫu nhiên | ~95                                                         | ~80                                        | ~55                                   |
| Dư công    | 150 (chạm trần)                                             | 40                                         | 0                                     |
| Chuỗi      | ~650                                                        | 150                                        | 50                                    |
| Hạng tháng | 200                                                         | 50                                         | 0                                     |
| **Tổng**   | **~1.095 điểm ≈ 109.500 đ** (≈ 3–4 combo bánh giò & cà phê) | **~320 điểm ≈ 32.000 đ** (≈ 1–2 ly cà phê) | **~105 điểm ≈ 10.500 đ** (1 lon nước) |

Giả sử 100 nhân viên chia 20% xuất sắc / 50% tốt / 30% trung bình → **~4,1 triệu đ/tháng ≈ 49 triệu đ/năm**. Nếu ngân sách Sponsor duyệt thấp hơn, chỉ cần đổi **hệ số** (ví dụ 1 điểm ≈ 80 đ → giá điểm mọi món tăng 25%), không cần sửa luật.

### A.9 Ví điểm (REQ-23)

- Điểm ghi theo sổ cái (chỉ thêm dòng, không sửa); điều chỉnh tay phải có lý do, người điều chỉnh khác người nhận (REQ-02).
- **Hết hạn sau 6 tháng** kể từ ngày nhận (dùng điểm cũ trước); nhắc trước 14 ngày. Hạn bắt đầu tính từ ngày mở quầy đổi quà.
- Không chuyển cho người khác, không đổi tiền mặt; nghỉ việc → báo trước để đổi, sau ngày nghỉ việc điểm bị hủy.

### A.10 Đổi quà Solace (REQ-25, 26)

| Quy tắc   | Giá trị đề xuất                                                                    |
| --------- | ---------------------------------------------------------------------------------- |
| Giá điểm  | Giá bán (đ) ÷ 100, làm tròn lên bội số 10 (Phụ lục B)                              |
| Không đổi | Món phụ thu (Tẩy đá 2.000 đ), món "Tạm hết"                                        |
| Giới hạn  | Tối đa 2 món/người/ngày                                                            |
| Phiếu đổi | QR hiệu lực 15 phút, điểm bị giữ; quầy xác nhận mới trừ; hết hạn trả điểm          |
| Đối soát  | Cuối tháng xuất báo cáo món × số lượng × giá bán để thanh toán cho Solace (REQ-27) |

### A.11 ~~HR chấm hộ (REQ-28)~~ — **Bỏ (v1.1, 16/11/2026)**
Người yêu cầu chốt 16/11/2026: **không ai chấm hộ** (kể cả HR), bỏ danh sách "không có máy phù hợp". Mỗi nhân viên tự chấm trên điện thoại của mình. Quên / hỏng / hết pin điện thoại → tạo **đơn bù công** (REQ-13) với giờ vào / ra thật trong hạn 3 ngày làm việc; HR duyệt → ngày đó có hậu tố BC: tính công, **giữ chuỗi trong hạn mức 2 lần/tháng** (A.4), **không nhận điểm** hộp / dư công ngày đó.

### A.12 Giới hạn cứng của cấu hình điểm (REQ-24, chốt v0.9)
Mọi con số điểm đều **cấu hình được** (lưu trong database; màn hình cấu hình làm sau hạn), nhưng không được vượt các **giới hạn cứng** dưới đây. Giới hạn cứng nằm trong code, chỉ đổi được bằng cách sửa code, nên dù cấu hình sai cũng không thể làm điểm ngẫu nhiên "bùng nổ".

| Nguồn điểm | Mặc định (Phụ lục A.4–A.7) | Giới hạn cứng |
|---|---|---|
| Hộp điểm ngẫu nhiên — một lần quay (không tính Jackpot) | 2 – 15 | **≤ 20** |
| Jackpot — một lần | 50 | **≤ 50**; ≤ 1 lần/người/tháng; ≤ 10 lần/công ty/tháng (mặc định 5) |
| Kỳ vọng điểm ngẫu nhiên mỗi ngày (hệ thống tự tính từ bảng xác suất) | ≈ 4,5 | **≤ 8** — lưu cấu hình bị từ chối nếu vượt |
| Điểm ngẫu nhiên / người / tháng | 150 | **≤ 200** |
| Dư công / ngày · / tháng | 12 · 150 | **≤ 15 · ≤ 200** |
| Một mốc chuỗi · tổng một chu kỳ 20 ngày | 300 · 650 | **≤ 500 · ≤ 1.000** |
| Hạng tháng | 200 | **≤ 300** |
| **Tổng mọi nguồn / người / tháng** | ~1.095 (xuất sắc) | **≤ 1.500** (≈ 150.000 đ) — phần vượt không được cộng |
| Ngân sách điểm toàn công ty / tháng | ~4–5 triệu đ (cấu hình được) | Cảnh báo khi đạt 80%; khi đạt 100% Admin chọn: chỉ cảnh báo, hoặc tạm dừng hộp điểm tới tháng sau (chấm công vẫn bình thường) |

Thay đổi cấu hình: có hiệu lực **từ ngày hôm sau** trở đi, không áp dụng ngược; ghi nhật ký (REQ-17).

### A.13 Mẫu Excel bảng công tháng (REQ-15, BA quyết theo v0.9)
**Sheet 1 — "Bảng công":** mỗi dòng một nhân viên (Mã NV, Họ tên, Phòng ban nếu có); cột ngày 1 → 31; Thứ 7, Chủ nhật tô xám.

| Ký hiệu | Nghĩa | Công |
|---|---|---|
| X | Đủ công, đúng giờ | 1 |
| M | Đi muộn nhưng đủ 8 tiếng | 1 |
| ½ | Làm nửa ngày (≥ 4 tiếng, < 8 tiếng), nửa còn lại nghỉ không phép | 0,5 |
| P / P½ | Nghỉ phép cả ngày / nửa ngày (nửa còn lại đi làm) | 0 / 0,5 công làm + 0,5 phép |
| CT | Công tác | 1 |
| L | Lễ, nghỉ bù | 1 (theo luật) |
| V | Vắng không phép | 0 |
| BC · SC | Ngày có bù công · sự cố hệ thống (CH — chấm hộ — bỏ v1.1) (ghi thêm sau ký hiệu chính, ví dụ "X·BC") | theo ký hiệu chính |

Cột tổng cuối dòng: **Tổng công**, ngày phép, số lần đi muộn, tổng phút thiếu, tổng phút dư, số lần bù công (cột "số lần chấm hộ" bỏ v1.1).

**Sheet 2 — "Chi tiết":** mỗi dòng một người một ngày: ngày, giờ vào, giờ ra, phút làm thực, trạng thái, nguồn (Passkey / ngoại lệ thiết bị / bù công / sự cố), ghi chú.

### A.14 Xử lý sự cố chấm công (REQ-39, bổ sung v0.9)
Bối cảnh: máy chấm công HR đang dùng **hay lỗi** (theo người yêu cầu). Hệ thống mới phải có cách xử lý khi chính nó gặp sự cố, để không lặp lại vấn đề cũ.

| Sự cố | Cách xử lý |
|---|---|
| Server, mạng hoặc Wi-Fi văn phòng lỗi, nhiều người không chấm được | HR **khai báo sự cố** (từ giờ – đến giờ, toàn công ty hoặc danh sách người) → những người bị ảnh hưởng được **bù công hàng loạt** theo giờ HR xác nhận (mặc định giờ họ khai, hoặc 08:30 / 17:30); **không** tính vào hạn mức 2 lần bù công/tháng; **giữ chuỗi**, không mất điểm hạng; không quay bù hộp điểm |
| Passkey lỗi trên máy một người | Ngoại lệ thiết bị (§1.5) hoặc đơn bù công (REQ-13) |
| Người dùng báo lỗi | Nút "Báo lỗi chấm công" trong app → HR nhận (và qua Telegram khi có REQ-33) |
| Chuyển đổi từ máy cũ | Chạy **song song máy chấm công cũ** trong thời gian dùng thử (tới 18/11), giữ máy cũ làm dự phòng thêm 2 tuần [Giả định A-38]; bảng công tháng 11 ghép từ máy cũ (trước ngày dùng app) và app (từ ngày dùng app) — Q-23 |

## Phụ lục B — Bảng giá điểm quy đổi từ menu Solace (hệ số 1 điểm ≈ 100 đ)

| Giá bán  | Giá điểm | Món (theo danh sách người yêu cầu gửi)                                                                                                                                                                                                                               |
| -------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.000 đ  | 50       | Trà đá                                                                                                                                                                                                                                                               |
| 10.000 đ | 100      | 7up, Boss coffee lon (tạm hết), Goodmood chai, Nước ép cam, Pepsi lon, Pepsi kem dâu, Pepsi phúc bồn tử, Rockstar lon, Sting chai, Sting lon (tạm hết), Sting vàng lon (tạm hết)                                                                                     |
| 12.000 đ | 120      | Dừa trái                                                                                                                                                                                                                                                             |
| 15.000 đ | 150      | Bánh cookie chocolate, Bánh giò, Cơm cháy chà bông trứng muối, Hạt dẻ cười, Hạt điều (tạm hết), Hạt điều tẩm vị, Kẹo matcha sữa, Mì bò cải chua YESMOM, Mì lẩu thái LIFECUP (tạm hết), Mì sườn heo YESMOM, Mì tôm chua cay YESMOM, Trà tắc, Trà chanh, Việt quất sấy |
| 17.000 đ | 170      | Bánh bao 1 trứng cút                                                                                                                                                                                                                                                 |
| 18.000 đ | 180      | Cà phê đen                                                                                                                                                                                                                                                           |
| 20.000 đ | 200      | Bánh bao xúc xích phô mai, Cà phê sữa, RedBull Thái, Trà chanh đào                                                                                                                                                                                                   |
| 22.000 đ | 220      | Bạc xỉu, Cà phê sữa tươi                                                                                                                                                                                                                                             |
| 25.000 đ | 250      | Bánh bao & nước cam, Bánh bao & nước ngọt, Bánh bao trứng muối, Chocolate, Matcha latte, Mỳ ly & nước cam (tạm hết), Mỳ ly & nước ngọt, Soda dâu, Soda dâu tằm, Soda việt quất, Sữa chua dâu tằm, Sữa chua việt quất, Sữa chua đào, Trà đào Hibiscus                 |
| 30.000 đ | 300      | Bánh giò & cà phê sữa, Bánh giò & cà phê đen, Mint chocolate, Mỳ ly & cà phê sữa, Mỳ ly & cà phê đen                                                                                                                                                                 |
| 2.000 đ  | —        | Tẩy đá size M (phụ thu, không đổi riêng)                                                                                                                                                                                                                             |

> Trạng thái "Tạm hết" lấy theo danh sách ngày 2026-11-11; trên hệ thống sẽ do quầy Solace cập nhật (REQ-25). BA hiểu chữ "Tạm hết" trong danh sách gốc thuộc về món **đứng ngay trước** nó — cần quầy Solace xác nhận.
