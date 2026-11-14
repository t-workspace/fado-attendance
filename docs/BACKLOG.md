---
project: "Fado Attendance (Ứng dụng chấm công vui vẻ)"
doc: BACKLOG
owner: "Nguyễn Minh Thuận (Product Owner)"
created: "2026-11-12"
updated: "2026-11-12"
language: "vi"
template: "FDVC-T05 v1.3 — Thuan, 2026-11-11"
---

# BACKLOG — Fado Attendance

## 0. How to Use

- **Session start:** đọc `GUIDE.md`, kiểm tra git status, đọc §1 và §2.
- **During session:** cập nhật task status ngay khi bắt đầu và khi xong; điều chưa verify ghi ngay dưới task.
- **Milestone end:** đạt Definition of Done (`SYSTEM_DESIGN.md` §6.9), commit, cập nhật §1 và §7.

| Convention | Values |
|---|---|
| Status | `todo` chưa làm · `doing` đang làm (ghi chú dở ở đâu) · `done` xong và đã verify · `blocked` bị block (xem §2) |
| Priority | `P0` must-have của phase · `P1` should-have · `P2` nice-to-have |
| Size | `S` tối đa nửa ngày · `M` khoảng 1 ngày · `L` 2–3 ngày |

**Mốc (Charter §6):** M1 Thống nhất 12/11 · M2 Thiết kế 12/11 · **M3 Dùng thử chiều T6 13/11** (dự phòng sáng T2 16/11) · **M4 Toàn công ty dùng sáng T2 16/11** · **M5 Phát hành chính thức 16:50 T4 18/11** · M6 Chốt tháng đầu 01/12 · M7 Đo kết quả 12/2026 → 02/2027.

**Thứ tự làm (PO đổi 14/11):** M9 → M7 → M12 (góp ý dùng thử) → M10 (xong 14/11) → M11 → M8 (Telegram sau cùng).
**Đường cắt nếu trễ (ADR-006):** đổi quà (M10) → Telegram (M8, M9-06) → selfie (M6-03, M6-04). Không cắt: M0 → M5, M6-01, M6-02, M7, M9-01 → M9-05, M11.
**Mốc kiểm tra:** 12:00 T5 12/11 Passkey ký được trên iPhone + Android? · tối T6 13/11 đã cho dùng thử? · tối T7 14/11 xong M5?

## 1. Resume Here

- **Last updated:** 2026-11-14, session 17 (Epic M10 xong — đổi quà Solace: danh mục 55 món, phiếu QR 15 phút giữ điểm, quầy quét / gõ mã xác nhận, báo cáo chi phí + ngân sách tháng. Session 16: Epic M12 xong — góp ý PO sau dùng thử: Thứ 7 14/11 là ngày làm việc, giờ làm 08:30–17:30 / khung chấm 07:30–20:00 do HR đặt ở SCR-023, vào sau 10:15 tối đa ½ công, mỗi ngày một lần ra, selfie vào + ra lên RustFS, tab Quy tắc chấm công. Epic M9, M7 xong từ session 15 — chờ PO đóng).
- **Current status:** Epic M1 → M5 Done (PO chấp nhận; M3, M4, M5 đóng 13/11). Epic M5: hạng tạm tính SCR-006, chốt tháng tự động ở yêu cầu đầu tiên sau khi hết tháng. PO đổi 13/11: hộp quà mọi giờ chấm vào, cộng ví ngay, popup mở hộp ngay sau chấm vào (BR-010, BR-011 — xem Spec Changes). **Epic M6 xong code (chờ PO đóng):** nội quy, khóa thiết bị, selfie + HR xem + cron xoá 60 ngày (RustFS local). M0-04 (repo GitHub), M0-07 Done. **Epic M4:** quy tắc điểm v1 + giới hạn cứng + sổ cái chỉ thêm, lời chúc từ kho (SCR-019 quản lý), hộp điểm treo → cộng / bay mất, dư công chênh lệch, 🔥 chuỗi + mốc + dải T2–T6 (SCR-002, SCR-006), ví điểm (SCR-006) + HR điều chỉnh tay (SCR-016). AC-036, AC-038 đạt nốt phần chuỗi / hộp.
- **Verified (session 6):** `pnpm lint`, `pnpm typecheck`, `pnpm test` (147 test, gồm 49 test M4: 29 engine + 20 database), `pnpm build` pass. Trình duyệt: Admin Thử chấm ra lần 2 → biên nhận "Vất vả rồi Thử! 1 giờ 16 phút làm việc" (lời chúc từ kho) + 🔥 0 ngày; SCR-002 / SCR-006 thẻ 🔥 + dải T2–T6 (T5 hôm nay ✕ vì Thiếu công); SCR-019 hiện kho lời chúc + quy tắc v1 (kỳ vọng 4,54), biến `{name}` bị báo lỗi; HR mở SCR-016 của Admin Thử, điều chỉnh +10 → số dư 10, lịch sử "Điều chỉnh". `pnpm rules:save` từ chối cấu hình kỳ vọng 9.
- **Verified (session 5):** `pnpm lint`, `pnpm typecheck`, `pnpm test` (98 test), `pnpm build` pass. Trình duyệt: SCR-019 hiện lịch 2026 từ seed; chọn "Làm bù" cho ngày Thứ 5 → báo "Ngày làm bù phải là Thứ 7 hoặc Chủ nhật", nút Lưu khoá; khai hôm nay là nghỉ bù → SCR-002 hiện badge "Lễ" + "Hôm nay không phải ngày làm việc"; xoá → SCR-020 lọc "Lịch làm việc" thấy 2 dòng. Ngày thường: "Thiếu công · 0 phút" (vào = ra 15:57).
- **Verified (session 4):** `pnpm lint`, `pnpm typecheck`, `pnpm test` (71 test, gồm 46 test database dev — ký Passkey bằng authenticator giả lập ES256), `pnpm build` đều pass. Trình duyệt: 4G (IP ngoài danh sách) → "Bạn chưa kết nối Wi-Fi Fado"; Admin thêm `::1/128` → "Đang ở mạng văn phòng"; thiết bị chờ duyệt → "Thiết bị đang chờ HR duyệt"; HR duyệt → chấm vào (biên nhận + giờ vào trên thẻ Hôm nay, nút đổi thành Chấm ra) → chấm ra ("Ra hh:mm · làm …"); SCR-020 lọc theo người thấy "Chờ duyệt → Đang dùng".
- **Not yet verified:** hiệu ứng mở hộp (AC-042) và chúc mừng mốc chuỗi (AC-054) trên trình duyệt — cần chấm vào trước 09:00 / đủ 5 ngày đúng giờ thật (dữ liệu đã kiểm bằng test); thời gian chấm sau khi thêm điểm (nhiều truy vấn hơn trong transaction — đo lại khi deploy, database Coolify cùng máy); Passkey thật trên iPhone + Android và ≤ 3 s (cần M0-05 deploy HTTPS + O-08); IP thật qua proxy Coolify từ Wi-Fi văn phòng (AC-025, O-01); đăng nhập Fado SSO thật (O-05); bấm Lưu vai trò ở SCR-018 (AC-003).
- **Lưu ý dev:** (1) từ session 5 `lib/db.ts` tự thay Prisma Client cũ trong `globalThis` sau `db:generate` (không cần khởi động lại `pnpm dev`). Nếu `prisma migrate` báo "Timed out trying to acquire a postgres advisory lock": còn một `prisma migrate dev` cũ treo chờ nhập tên — tắt nó (hoặc tạm dùng `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1` khi chắc không có migrate nào khác đang chạy). (2) `prisma migrate dev` **treo chờ nhập tên migration** nếu schema lệch database — dùng `--create-only`, kiểm lệch bằng `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`. Cột generated `work_date` đã khai `@default(dbgenerated(...))` để Prisma không thấy lệch.
- **Test data (database dev):** `reward_rule_sets` v1 + 11 câu chúc (từ migration); Admin Thử có 1 giao dịch điều chỉnh +10 (HR Thử, session 6) và đã chấm ra lần 2 lúc 17:13 ngày 12/11. `calendar_days` có seed lễ 2026–2027 (từ migration). `office_networks` có `::1/128` (máy local). `Admin Thử` có thiết bị Đang dùng (Passkey giả lập, khoá trong localStorage của trình duyệt Claude) và đã chấm vào/ra ngày 12/11; `Nhân viên Thử` có thiết bị Đang dùng + ngoại lệ tới 26/11; `HR Thử`, `Nhân viên Không có máy` mỗi người 1 thiết bị Chờ duyệt.
- **Lưu ý dev (session 6):** công cụ Bash của AI hỏng khi heredoc có emoji — sửa file bằng script ghi trong scratchpad. Nạp quy tắc điểm mới: `pnpm rules:save <file.json> <YYYY-MM-DD> <email Admin>` (`--print` in quy tắc hiện tại); chạy với `--conditions=react-server` nên dùng được code `server-only`.
- **Verified (session 17 — M10):** `pnpm lint`, `pnpm typecheck`, `pnpm build` pass; cả bộ 237 test pass (26 file; mới: `solace.test` 4, `solace.db` 6). Trình duyệt (375 px): NV có phiếu "Bánh giò & cà phê sữa" → QR + mã 460143 + "Còn 14:52", khả dụng 3 (số dư 303 · đang giữ 300), 1/2 món; Quầy Solace gõ 460143 → Đang giữ, Nhân viên Thử, 300 điểm → bấm Đã giao → "Đã giao lúc 20:42 · Quầy Solace Thử", Đã giao hôm nay (1); NV thấy "Đã giao · trừ 300 điểm"; Admin SCR-017 chi phí 30.000 đ, 1 phiếu; SCR-021 55 món, không tràn ngang. **Chưa kiểm:** quét QR bằng camera thật ở quầy (cần điện thoại / máy có camera sau), bấm Đổi trên SCR-010 bằng tay (phiếu thử tạo bằng hàm server). Lưu ý dev: chạy `pnpm build` khi `next dev` đang chạy làm trang tải lại liên tục — tắt dev server trước khi build, nếu đã bị thì xoá `.next/dev` rồi chạy lại.
- **Session 18 (15/11 — góp ý PO SCR-010):** danh mục đổi quà phải kéo dài → thanh tìm + chip lọc (Tất cả · Đủ điểm · từng mức điểm) dính trên đầu, lưới 2 cột, "Hết lượt hôm nay" báo một lần. Kiểm 375 px: thanh lọc dính khi cuộn, chip 150 điểm còn 14 món, không tràn ngang, console sạch; cả bộ 237 test pass. PO tự bấm Đổi trên SCR-010 bằng tay → phiếu 7up (mã 866357). **Dev data:** HR Thử điều chỉnh +500 cho Nhân viên Thử (số dư 503) để PO thử đổi quà.
- **Verified (session 16):** `pnpm lint`, `pnpm typecheck`, `pnpm build` pass; cả bộ 227 test pass (lượt chạy đầu 217/224: 7 test cũ giả định Thứ 7 14/11 nghỉ hoặc chấm ra nhiều lần — sửa theo M12 rồi chạy lại `calendar.db`, `rewards.db`, `tier.db` 31/31; thêm `work-rules.test` (10), `work-rules.db` (3); sửa `compute-day`, `requests`, `attendance.db`, `selfie.db`). Trình duyệt (server `next dev` cổng 3000 của PO): SCR-005 tab Quy tắc chấm công đủ nội dung (giờ 08:30–17:30, dải giờ, ký hiệu, 6 ví dụ, 8 tình huống); SCR-002 Thứ 7 14/11 tính công ("Nửa ngày"), dòng giờ làm, sau khi chấm ra hiện "Đã chấm xong hôm nay · ra 16:17" thay nút; SCR-023 (HR Thử) hiện form + xem trước + lịch sử 2 bộ giờ; NV mở SCR-023 → Không có quyền. **Chưa kiểm trên trình duyệt:** bấm Lưu / Xoá ở SCR-023, chụp selfie bằng camera thật, chấm ngoài khung giờ (khung trình duyệt của AI bị ẩn nên không gõ / bấm được — đã kiểm bằng test). RustFS local: bucket có, trước session 16 chưa có ảnh nào.
- **Dev data (session 16):** migration M12 đã áp lên database dev; các lần chấm ra trùng cũ (VD Nhân viên Thử 14/11 ra 11:10 + 16:17) giữ lần cuối, lần trước đánh dấu thay thế. `work_schedules` có 2 dòng seed (01/01/2026, 14/11/2026). Trình duyệt AI đang đăng nhập HR Thử.
- **Verified (session 15):** `pnpm lint`, `pnpm typecheck`, `pnpm build` pass; cả bộ 214 test pass (213 ở lượt đầu + `corrections.db` chạy lại sau khi sửa kỳ vọng ngày lễ chưa tới); test mới `corrections.test` (11), `corrections.db` (7). Trình duyệt (375 px): SCR-007 lịch 11/2026; NV tạo bù công 13/11 vào 08:30 / ra 17:30 → Chờ duyệt (SCR-008, SCR-012); duyệt (hàm server dưới tên HR Thử — khung trình duyệt bị ẩn, không bấm được) → SCR-015 "X·BC", SCR-016 sự kiện cũ "Đã thay thế"; tải `bang-cong-2026-11.xlsx` (HR 200, NV 403); NV mở `/hr/timesheet` → Không có quyền; SCR-013, SCR-014 hiện đủ. **Chưa kiểm trên trình duyệt:** bấm Duyệt / Chấm hộ / Khai báo sự cố / gửi Báo lỗi bằng tay (đã kiểm bằng test database).
- **Verified (session 14):** `pnpm lint`, `pnpm typecheck`, `pnpm build` pass; `pnpm test` 196 test chạy, 7 test cũ giả định Thứ 7 nghỉ đã sửa theo T2–T7 rồi chạy lại pass (`tier.db`, `rewards.db`), thêm `requests.test` (8), `requests.db` (6), `attendance.db` +1 (WFH chấm bằng 4G). Trình duyệt (375 px): NV tạo WFH buổi chiều Thứ 7 14/11 → "Khoảng ngày đã chọn không có ngày làm việc"; 16/11 → "Chờ duyệt" ở SCR-008; HR SCR-012 Từ chối trống lý do → "Vui lòng nhập lý do", có lý do → tab Đã xử lý hiện người duyệt + ghi chú; SCR-002 dải 🔥 T2–T7, Thứ 7 14/11 "Ngày nghỉ". Chưa kiểm trên trình duyệt: chấm công thật ngoài Wi-Fi trong buổi WFH đã duyệt (đã kiểm bằng test database).
- **Next task:** PO xem Epic M10 (đổi quà) và chốt O-07 (người đứng quầy, giờ mở); PO xác nhận giả định còn lại của M12 ("đủ 8 tiếng" tính trong khung chấm, không xét về sớm trước 17:30 — vào sau 10:15 vẫn chấm được, tối đa ½ công: PO đã đồng ý 14/11) và đóng Epic M6, M9, M7, M12; M10 đổi quà Solace (chờ O-07); M11 UAT; M0-06 PWA; M0-05 deploy (chờ O-05 Fado SSO + DNS; O-08 điện thoại thử); nội quy thật từ HR (O-06); PO xác nhận định nghĩa "vắng".

## 2. Blocked by Owner (Chờ chủ dự án)

| ID | Item | Impact | Needed before |
|---|---|---|---|
| O-01 | Q-17: IP public tĩnh văn phòng (IPv4/IPv6) và IP đi ra của VPN công ty | Không cấu hình được `office_networks`, không cho dùng thử được (M2-01) | M3 — 13/11 |
| O-02 | Q-22: người duyệt thay cho Admin kiêm HR duy nhất | Thiết bị, đơn, điều chỉnh của chính người yêu cầu không duyệt được (BR-001) | M1-02 — 12/11 |
| O-03 | ~~Duyệt SYSTEM_DESIGN và các ADR Proposed~~ — **Đã duyệt 2026-11-12** (ADR-001 chờ init-project điền phiên bản) | — | Xong |
| O-04 | ~~Chọn màu chủ đạo và màu "vui"~~ — **Đã chốt 2026-11-12:** Xanh dương + Cam, chế độ tối theo máy (`STYLE_DESIGN.md` v1.0) | — | Xong |
| O-05 | Fado SSO: `OIDC_CLIENT_SECRET` của test client (local) và client riêng cho `attendance.fadoai.com` (Production); DNS trỏ về Coolify | Chưa đăng nhập được bằng tài khoản Fado thật (đang dùng đăng nhập thử) | M0-03, M0-05 |
| O-06 | HR ban hành nội quy chấm công + điều khoản dữ liệu (nội dung cho `policy_versions`) | Không bật được FR-024, selfie | M6-01 — 15/11 |
| O-07 | Q-03: người đứng quầy Solace, giờ mở | Không chạy được đổi quà | M10 — 17/11 |
| O-08 | Thiết bị thử: ≥ 1 iPhone (iOS ≥ 16.4) + ≥ 1 Android (≥ 9) tại văn phòng | Không kiểm được Passkey (AC-009, AC-016, AC-073) | M1-01 — 12/11 |

## 3. Phase 1 (trong hạn: 11/11 → 18/11)

Definition of Done chung: `SYSTEM_DESIGN.md` §6.9.

### Epic M0 — Project Setup (Phase 0, tối T4 11/11)

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M0-01 | Dựng dự án bằng `init-project`, áp dụng `STYLE_DESIGN.md` v1.0 (app nhân viên mobile-first + khu quản lý có sidebar; tham khảo prototype trang Chấm công) | — | P0 | S | O-03 | done |
|  | ↳ Next.js 16.4.6 + shadcn (base-nova), Inter + lucide, token STYLE_DESIGN v1.0, app shell nhân viên (thanh dưới) + khu quản lý (sidebar), trang "sắp có" cho mọi SCR. Lint, typecheck, test, build pass |  |  |  |  |  |
| M0-02 | Dev database, migration đầu (`users`, `user_roles`, `audit_logs` + trigger chỉ thêm — ADR-014), seed user thử cho từng role | — | P0 | S | M0-01 | done |
|  | ↳ Supabase dev: bảng `users`, `user_roles` (migration `init_users`), seed 5 người dùng thử. `audit_logs` + trigger chuyển sang M0-07 |  |  |  |  |  |
| M0-03 | Đăng nhập Fado SSO + hồ sơ lần đầu + phân quyền `requireRole`/`scopeWhere`/`assertNotSelf` + màn hình Người dùng & vai trò (AC-001 → AC-004; BR-001, BR-032; API-001 → API-004; SCR-001, SCR-018) | FR-001, FR-002 | P0 | M | M0-02, O-05 | doing |
|  | ↳ Xong: luồng Fado SSO BFF (login/callback/logout), `requireRole`/`scopeWhere`/`assertNotSelf`, SCR-018 gán vai trò, đăng nhập thử theo vai trò. **Chưa verify AC-001/AC-002** — thiếu `OIDC_CLIENT_SECRET` của test client (O-05) |  |  |  |  |  |
| M0-04 | Tạo repo GitLab, push commit đầu | — | P0 | S | M0-01 | done |
|  | ↳ PO đổi sang **GitHub** (`origin` = github.com/nmthuann/fado-attendance), đã push các commit; PO xác nhận done 12/11 |  |  |  |  |  |
| M0-05 | Deploy khung lên Coolify `attendance.fadoai.com` + `GET /api/health` + `GET /api/whoami-ip` (API-020, API-054), kiểm từ Wi-Fi văn phòng (T-02) | FR-010 | P0 | S | M0-04 | todo |
|  | ↳ Đã có `GET /api/health`, `GET /api/whoami-ip`, Dockerfile tự migrate; còn deploy lên Coolify (cần cho thử Passkey trên điện thoại qua HTTPS) |  |  |  |  |  |
| M0-06 | PWA: manifest, icon, mở thẳng SCR-002, banner mất mạng (AC-005, AC-006) | FR-003 | P0 | S | M0-01 | todo |
| M0-07 | Migration `audit_logs` + trigger chỉ thêm (ADR-014) + nhật ký thao tác + màn hình Admin xem nhật ký (AC-007, AC-008; API-005; SCR-020) | FR-004 | P0 | S | M0-02 | done |
|  | ↳ Migration `audit_logs_device_exceptions` + `audit_append_only_message` (bảng + trigger chỉ thêm), `lib/audit.ts` `writeAudit()`, API-005 `listAuditLogs` (lọc người làm / bị tác động, loại, ngày giờ VN), SCR-020 `/admin/audit` chỉ xem; đổi vai trò (API-003) ghi nhật ký + lần tự đổi bị chặn. AC-007, AC-008 đạt (test + trình duyệt) |  |  |  |  |  |

### Epic M1 — UC-002 Đăng ký & duyệt thiết bị (Phase 1, sáng T5 12/11 — làm đầu tiên)

> **Done 12/11/2026 — Product Owner chấp nhận đóng Epic.** Chuyển tiếp, chưa kiểm: Passkey thật trên iPhone + Android (AC-009, cần M0-05 + O-08) → kiểm khi deploy; vế "chấm được / bị từ chối" của AC-011, AC-012, AC-014, AC-015 → kiểm ở M2-02. O-02 (người duyệt thay) vẫn mở.

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M1-01 | Migration `devices`, `webauthn_challenges`; đăng ký Passkey trên điện thoại (AC-009, AC-010; BR-004; API-006, API-007; SCR-004). **Thử trên iPhone + Android trước 12:00** | FR-005 | P0 | M | M0-03, O-08 | done |
|  | ↳ Xong code: migration `devices_webauthn` (unique một phần + CHECK), `lib/webauthn`, API-006/007 (`features/devices`), SCR-004 `/me/device`. 22 test pass (6 test chạy trên database dev). Thử trên trình duyệt với authenticator giả lập: đăng ký → "Chờ duyệt"; hủy → "Bạn đã hủy đăng ký" (AC-010 đạt); đăng ký lại → máy cũ "Từ chối". **Chưa verify:** Passkey thật trên iPhone + Android (cần M0-05 HTTPS + O-08); "HR thấy trong danh sách chờ" của AC-009 cần SCR-011 (M1-02) |  |  |  |  |  |
| M1-02 | HR duyệt / từ chối / thu hồi, một thiết bị đang dùng, chặn tự duyệt (AC-011 → AC-013; BR-001, BR-002; API-008 → API-011; SCR-011) | FR-006 | P0 | S | M1-01, O-02 | done |
|  | ↳ Xong: API-008 → API-011 (`features/devices/review.ts`, `review-actions.ts`), SCR-011 tab Chờ duyệt / Đang dùng, số đếm trên menu, nhật ký. AC-013 đạt. **Còn:** "C chấm vào được" (AC-011), "chấm bằng máy A bị từ chối" (AC-012) — kiểm ở M2-02. O-02 chưa có người duyệt thay: thiết bị của Admin kiêm HR chưa ai duyệt được |  |  |  |  |  |
| M1-03 | Migration `device_exceptions`; ngoại lệ thiết bị ≤ 14 ngày (AC-014, AC-015; BR-018; API-012, API-013; SCR-011) | FR-007 | P0 | S | M1-02 | done |
|  | ↳ Xong: migration (CHECK ≤ 14 ngày, EXCLUDE), API-012/013, tab Ngoại lệ ở SCR-011, `findActiveDeviceException()` cho M2-02; bật lại = gia hạn. **Còn:** "lần chấm gắn nhãn" (AC-014), "chấm bị từ chối khi hết hạn" (AC-015) — kiểm ở M2-02 |  |  |  |  |  |

### Epic M2 — UC-003 / UC-004 Chấm vào / ra (Phase 1, T5 12/11)

> **Done 12/11/2026 — Product Owner chấp nhận đóng Epic.** Chuyển tiếp, chưa kiểm: IP văn phòng thật (O-01) và `TRUSTED_PROXY_HOPS` trên bản deploy từ Wi-Fi văn phòng (AC-025, T-02) → kiểm ở M0-05; đo ≤ 3 s trên điện thoại thật (AC-016, NFR-001) → kiểm khi deploy (M0-05 + O-08); hộp điểm + chuỗi trên biên nhận (AC-016) → M4-03, M4-05; lời chúc từ kho → M4-02; điểm dư công chênh lệch (AC-022) → M4-04; giới hạn 10 lần/phút (§3.5 [Giả định]) → làm cùng M0-05.

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M2-01 | Migration `office_networks`; `lib/client-ip` theo `TRUSTED_PROXY_HOPS` (ADR-010); Admin quản lý dải IP (AC-023 → AC-026; BR-005; API-018, API-019; SCR-019) | FR-010 | P0 | S | M0-05, O-01 | done |
|  | ↳ Xong: migration `attendance` (bảng `office_networks` kiểu `cidr`), `features/attendance/networks.ts` (so khớp `<<=`, ALLOW và không BLOCK), `normalizeIp` (IPv4 nhúng IPv6, cổng), API-018/019 + nhật ký, SCR-019 mục Mạng văn phòng (hiện IP máy mình + "Dùng IP này"), API-020 trả `matched`. AC-023, AC-024, AC-026 đạt. **Còn:** IP văn phòng thật (O-01) và kiểm `TRUSTED_PROXY_HOPS` trên bản deploy từ Wi-Fi văn phòng (AC-025, T-02, cần M0-05). Database dev đang có `::1/128` (máy local) |  |  |  |  |  |
| M2-02 | Migration `attendance_events`; chấm vào ký challenge, chặn chấm 2 lần, idempotency (AC-016 → AC-019; BR-003, BR-004, BR-006; API-015 → API-017; SCR-002, SCR-003) | FR-008 | P0 | M | M1-02, M2-01 | done |
|  | ↳ Xong: bảng `attendance_events` (`work_date` generated theo giờ VN, unique một IN/ngày, CHECK nguồn), `features/attendance/check.ts` API-015 → API-017 (Passkey hoặc ngoại lệ thiết bị; máy đã thu hồi vẫn ký được để báo đúng lý do), nút Chấm + biên nhận SCR-003 (sheet). AC-017, AC-018, AC-019 đạt; vế chấm của AC-011, AC-012, AC-014, AC-015 đạt. **Còn (AC-016):** hộp điểm + chuỗi (M4-03, M4-05), lời chúc từ kho (M4-02 — đang dùng câu mặc định), đo ≤ 3 s trên điện thoại thật (~3 s ở dev với database Supabase Mumbai); giới hạn 10 lần/phút (§3.5 [Giả định]) chưa làm |  |  |  |  |  |
| M2-03 | Chấm ra, ra nhiều lần lấy lần cuối (AC-020 → AC-022; BR-006, BR-007; API-015, API-016; SCR-002, SCR-003) | FR-009 | P0 | S | M2-02 | done |
|  | ↳ Xong: chấm ra cần đã chấm vào, ra nhiều lần lấy lần cuối, `engine/work-minutes.ts` (BR-007, dùng lại ở M3-02 `computeDay`), biên nhận "Ra hh:mm · làm x giờ y phút", cờ ra sau 20:00. AC-020, AC-021 đạt. **Còn (AC-022):** điểm dư công bằng giao dịch chênh lệch (M4-04) |  |  |  |  |  |

### Epic M3 — UC-005 Tính công + UC-008 Lịch (Phase 1, T6 13/11)

> **Done 13/11/2026 — Product Owner chấp nhận đóng Epic** (xong code 12/11). Chuyển tiếp: "chuỗi giữ" ngày lễ (AC-036) → M4-05; "không hộp điểm" ngày không làm việc (AC-038) → M4-03.

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M3-01 | Migration `calendar_days` + seed lễ 2026–2027; Admin quản lý lịch (AC-036 → AC-038; BR-009; API-021, API-022; SCR-019) | FR-012 | P0 | S | M0-03 | done |
|  | ↳ Xong: migration `calendar_days` (CHECK làm bù T7/CN, nghỉ bù T2–T6) + seed 27 ngày lễ / nghỉ bù 2026–2027 trong migration, `features/attendance/calendar.ts` API-021/022 + nhật ký (`calendar_day.*`, lọc "Lịch làm việc" ở SCR-020), `engine/workday.ts` (BR-009), SCR-019 mục Lịch làm việc (chọn năm, báo ngay khi loại ngày không khớp thứ, xoá có xác nhận). Chấm ngày không làm việc: biên nhận + SCR-002 báo "Hôm nay không phải ngày làm việc", 0 công. AC-037 đạt; AC-036, AC-038 đạt phần lịch / công. **Còn:** "chuỗi giữ" (AC-036) → M4-05 dùng `onTime` / `workday` của `computeDay`; "không hộp điểm" (AC-038) → M4-03 bỏ qua ngày `workday = false`. **[Giả định] cần HR xác nhận (Q-26):** công ty có nghỉ Ngày Văn hóa Việt Nam 24/11/2026 không (đang seed là ngày lễ); Quốc khánh 2026 chọn 01/09 |  |  |  |  |  |
| M3-02 | `engine/computeDay` (hàm thuần + unit test theo mọi ví dụ BR-007, BR-008), `lib/time` giờ VN; hiện trạng thái ngày trên SCR-002 (AC-027 → AC-035; BR-007, BR-008, BR-031) | FR-011 | P0 | M | M2-03, M3-01 | done |
|  | ↳ Xong: `engine/compute-day.ts` — phút làm thực, trạng thái (Đúng giờ, Đủ công, Đi muộn, Nửa ngày, Thiếu công, Thiếu chấm ra, Vắng, Lễ, Cần HR kiểm tra, Đang làm, Chưa chấm…), công 0/0,5/1, ký hiệu A.13 + hậu tố ·BC ·CH ·SC, cờ ra sau 20:00, `onTime` cho chuỗi; đã chừa tham số đơn phép / công tác cho M9. SCR-002 badge trạng thái + phút làm; biên nhận chấm ra có "Đúng giờ · 1 công". 22 unit test (`tests/compute-day.test.ts`) + 5 test database (`tests/calendar.db.test.ts`). AC-027 → AC-035 đạt. Lịch tháng (SCR-007) và bảng công (SCR-015) dùng lại `computeDay` ở M9-03, M9-04 |  |  |  |  |  |
| M3-03 | Làm việc **Thứ 2 – Thứ 7 từ 16/11/2026** (BR-009 sửa — Spec Changes 14/11): `engine/workday` theo ngày hiệu lực, migration sửa CHECK `calendar_days` (làm bù chỉ Chủ nhật, nghỉ bù được vào Thứ 7), bỏ nghỉ bù 03/05/2027 (lễ 01/05 rơi vào Thứ 7 là ngày làm việc); dải 🔥 T2–T7; câu chữ SCR-019 | FR-012, FR-011 | P0 | S | M3-01 | done |
|  | ↳ Xong 14/11: `SATURDAY_WORK_FROM = 2026-11-16`, `isWeekend` / `calendarKindError` theo ngày hiệu lực, migration `20261114090000_six_day_week` (CHECK mới, xoá làm bù Thứ 7 ≥ 16/11 và nghỉ bù 03/05/2027), dải 🔥 6 cột (Thứ 7 trước 16/11 hiện "–"), câu chữ SCR-019; test `compute-day`, `calendar.db`, `rewards.db`, `tier.db` sửa theo T2–T7 (pass). **Còn:** Tết 2027 trong seed vẫn theo lịch T2–T6 (nghỉ bù 04/02, 10/02) — Admin xem lại ở SCR-019 (Q-26) |  |  |  |  |  |

### Epic M4 — UC-003 / UC-004 / UC-007 Bốn tiêu chí vui (Phase 1, T6 13/11 → dùng thử chiều 13/11)

> **Done 13/11/2026 — Product Owner chấp nhận đóng Epic** (xong code 12/11). Chuyển tiếp, chưa kiểm: hiệu ứng mở hộp (AC-042) và chúc mừng mốc (AC-054) trên trình duyệt / điện thoại — cần chấm vào trước 09:00 và 5 ngày đúng giờ thật; điều kiện "nửa ngày phép" (M9-01), "ngân sách tạm dừng" (M10-03), "thiếu selfie" (M6-03) của hộp điểm nối khi có dữ liệu; tính lại mốc khi duyệt đơn (M7-01 gọi `settleDay`); hạng tạm tính trên SCR-006 (M5-01).

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M4-01 | Migration `reward_rule_sets`, `point_transactions` (+ trigger chỉ thêm); `HARD_LIMITS` + zod + seed quy tắc v1 theo PROPOSAL Phụ lục A; `applyCaps` trần tổng 1.500 (AC-069 → AC-072; BR-016; API-037; SCR-019 chỉ đọc) | FR-020 | P0 | S | M3-02 | done |
|  | ↳ Xong: migration `reward_rules_ledger` (seed v1 trong migration, `reward_rule_sets` + `point_transactions` chỉ thêm, CHECK + unique một phần STREAK/TIER), `engine/rules.ts` (`rewardConfigSchema`, `HARD_LIMITS`, `checkRules`), `rules.ts` (`ruleSetFor` theo ngày công, API-037 `saveRewardRuleSet` + nhật ký), `ledger.ts` (`award` cắt trần tổng, ghi lý do "Chạm trần tổng tháng"), SCR-019 mục Quy tắc điểm (chỉ đọc), `pnpm rules:save`. AC-069 → AC-072 đạt. [Giả định] điều chỉnh tay không tính / không bị cắt trần tổng |  |  |  |  |  |
| M4-02 | Migration `greetings` + seed câu chúc; lời chúc sáng / tạm biệt trên SCR-003; Admin sửa kho câu (AC-039 → AC-041; API-038, API-039) | FR-013 | P0 | S | M2-03 | done |
|  | ↳ Xong: migration `greetings` (+ 6 câu sáng, 5 câu tạm biệt), `engine/greeting.ts` (biến `{ten}` `{chuoi}` `{diem}` `{gio_lam}`, tự thêm số liệu, câu mặc định khi kho trống), `greetings.ts` API-038/039 + nhật ký (lọc "Lời chúc" ở SCR-020), SCR-019 mục Lời chúc (thêm, sửa, tạm tắt, xoá), biên nhận SCR-003 dùng câu từ kho. AC-039 → AC-041 đạt |  |  |  |  |  |
| M4-03 | Migration `reward_boxes`; hộp điểm ngẫu nhiên ở server + Jackpot khoá advisory + trần tháng; điểm treo → cộng/hủy khi chấm ra (AC-042 → AC-047; BR-010, BR-011; API-016; SCR-003) | FR-014 | P0 | M | M4-01 | done |
|  | ↳ Xong: migration `reward_boxes` (`points_drawn` + `points` sau trần), `daily.ts` `openBox` (chấm vào, `crypto.randomInt`, Jackpot ≤ 1/người, ≤ 5/công ty dưới khoá advisory tháng) + `settleDay` (chấm ra: đủ công → Đã cộng + giao dịch BOX một lần; thiếu → Đã hủy; ra lại đủ → cộng), `engine/points.ts`, SCR-003 hộp rung → chạm mở → số điểm + "Treo", Jackpot có pháo giấy (tắt khi giảm chuyển động), mất điểm treo giọng an ủi; SCR-002 / SCR-006 hiện hộp hôm nay. AC-043 → AC-047 đạt. **13/11 (góp ý PO):** popup mở hộp quà riêng sau biên nhận chấm vào (`components/gift-box-overlay.tsx`, GSAP): hộp SVG rung chờ → chạm: nén, lắc, nắp bật, chớp sáng, tia sáng theo loại hộp, hạt / pháo giấy (Jackpot nhiều hơn, vàng), số điểm đếm lên; ≤ 1,2 giây, chạm lần nữa tua tới kết quả, (x) đóng bất cứ lúc nào (điểm vẫn Treo, nút "Mở hộp quà hôm nay" ở SCR-002 / SCR-006 — `today-box.tsx`, ghi nhớ đã mở theo máy `box-seen.ts`), giảm chuyển động → hiện kết quả ngay. Trình duyệt (hộp mẫu, đã xoá): Khá +6, Jackpot +50, (x) khi chưa mở. **Còn:** xem trên điện thoại thật (60 hình/giây) — AC-042 |  |  |  |  |  |
| M4-04 | Điểm dư công bậc thang, giao dịch chênh lệch khi ra lần 2 (AC-048 → AC-053; BR-012; API-016) | FR-015 | P0 | S | M4-01 | done |
|  | ↳ Xong: `settleDay` ghi OVERTIME = min(bậc, trần ngày, trần tháng còn lại) − đã ghi; chỉ ngày làm việc, tự chấm (bù công / sự cố → 0; chấm hộ chỉ người không có máy); biên nhận "⏱ +n điểm dư công". AC-048 → AC-053 đạt, AC-022 đạt |  |  |  |  |  |
| M4-05 | `engine/streak` + mốc thưởng (tập mức đã trả của chuỗi), dải 🔥 T2–T6 trên SCR-002 (AC-054 → AC-060; BR-013, BR-014; API-016, API-017) | FR-016 | P0 | M | M3-02, M4-01 | done |
|  | ↳ Xong: `engine/streak.ts` (tác động từng loại ngày, hạn mức bù công / chấm hộ 2 lần/tháng, mốc lặp chu kỳ 20), `streak.ts` (`streakFor` tính khi đọc từ `computeDays`, `payMilestones` trả mốc chưa có trong chuỗi hiện tại, `streakView` + dải T2–T6), `features/attendance/days.ts`, thẻ 🔥 SCR-002 / SCR-006, chúc mừng mốc trên biên nhận. AC-055 → AC-060 đạt (phép, đơn bù công thật nối ở M7-01, M9-01), AC-036 đạt. **Còn:** xem hiệu ứng chúc mừng trên trình duyệt (AC-054) |  |  |  |  |  |
| M4-06 | Ví điểm: số dư, khả dụng, lịch sử; HR điều chỉnh tay (AC-067, AC-068; BR-017; API-036, API-040; SCR-006, SCR-016) | FR-019 | P0 | S | M4-01 | done |
|  | ↳ Xong: `wallet.ts` (`getWallet` — của mình, HR xem mọi người, người khác FORBIDDEN; `adjustPoints` — lý do bắt buộc, không tự điều chỉnh (lần thử ghi nhật ký `.denied`), không làm số dư âm, nhật ký `point.adjust`), SCR-006 `/rewards` (số dư, khả dụng, hộp hôm nay, 🔥, lịch sử phân trang), SCR-016 `/hr/timesheet/[userId]/[date]` tối thiểu (ngày công, lần chấm, điểm của ngày, ví + điều chỉnh), SCR-015 tạm liệt kê người để mở SCR-016. AC-067, AC-068 đạt. Khả dụng = số dư tới khi có phiếu đổi quà (M10-02) |  |  |  |  |  |

### Epic M5 — UC-006 / UC-007 Hạng chuyên cần tháng (Phase 1, T7 14/11)

> **Done 13/11/2026 — Product Owner chấp nhận đóng Epic.** PO đã chốt 13/11: "ngày bắt đầu dùng app" = ngày chấm đầu tiên (đăng nhập mà chưa chấm không bị tính vắng). Còn chờ PO xác nhận: "vắng" = ký hiệu V trên bảng công [Giả định].

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M5-01 | `engine/tier` hạng tạm tính + "còn thiếu để lên hạng" trên SCR-006 (AC-061, AC-062; BR-015; API-017, API-036) | FR-017 | P0 | S | M4-05 | done |
|  | ↳ Xong: `engine/tier.ts` (`tierStats`, `previewTier` — hạng theo ngày đã qua, mục tiêu = hạng cao nhất còn đạt được nếu đúng giờ mọi ngày còn lại, số ngày để giữ hạng), `tier.ts` `tierView`, thẻ hạng SCR-006 (`components/tier-card.tsx`) + hạng đã chốt tháng trước. AC-061, AC-062 đạt. [Giả định] "vắng" = ký hiệu V trên bảng công, P½ không tính ngày phải đi làm — chờ PO xác nhận. Chưa hiện trên SCR-002 (API-017 `tierPreview`) |  |  |  |  |  |
| M5-02 | Migration `month_closings`, `monthly_tiers`; `ensureMonthClosed` chốt một lần, ngưỡng tháng đầu ≥ 8 ngày (AC-063 → AC-066; BR-015) — **phải chạy đúng 01/12** | FR-018 | P0 | S | M5-01 | done |
|  | ↳ Xong: migration `month_closing` (CHECK ngày 1, chỉ thêm), `closeMonthIn` (thử khoá advisory theo tháng + `ON CONFLICT DO NOTHING` → chốt đúng một lần; tính cả công ty bằng `computeDaysForUsers` 2 truy vấn; snapshot `monthly_tiers` + giao dịch TIER qua `award` có trần tổng), `ensureMonthClosed` gọi trong `getCurrentUser` (nhớ tháng đã chốt trong tiến trình — các yêu cầu sau không đọc database; lỗi không chặn trang). AC-063 → AC-066 đạt. **Còn:** xem chốt thật ngày 01/12 (đọc log `[FR-018]`, kiểm `month_closings`) |  |  |  |  |  |

### Epic M6 — UC-002 / UC-003 / UC-013 Bằng chứng (Phase 2, CN 15/11)

> **Xong code 14/11/2026 — chờ Product Owner chấp nhận đóng Epic.** Còn: nội dung nội quy thật (O-06); bật `REQUIRE_DEVICE_KEY` khi mọi người đăng ký lại; storage + khóa riêng và Scheduled Task cron trên Coolify khi deploy (M0-05); thử camera / khóa thiết bị trên điện thoại thật (O-08).

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M6-01 | Migration `policy_versions`, `policy_acceptances`; màn hình nội quy & điều khoản, chặn chấm khi chưa đồng ý (AC-081, AC-082; BR-021; API-014; SCR-005) | FR-024 | P0 | S | M2-02, O-06 | done |
|  | ↳ Xong: migration `policy` (`policy_versions`, `policy_acceptances` chỉ thêm), `features/policy/policy.ts` (phiên bản hiệu lực = mới nhất có `effective_from ≤ hôm nay`; chưa ban hành → không chặn), chặn ở server action chấm (API-015/016) và đăng ký thiết bị (API-006/007) → `POLICY_NOT_ACCEPTED`, SCR-005 `/policy` + nút "Tôi đã đọc và đồng ý" (API-014), SCR-002 / SCR-004 thẻ "Đọc và đồng ý nội quy" thay nút, SCR-019 Admin ban hành (xem trước, xác nhận, đếm người đã đồng ý), nhật ký `policy_version.create`, `policy.accept`. AC-081, AC-082 đạt. **Còn:** nội dung thật từ HR (O-06) — chưa ban hành trên database dev |  |  |  |  |  |
| M6-02 | Khóa thiết bị bổ sung WebCrypto + bật `REQUIRE_DEVICE_KEY`; hướng dẫn bắt buộc cài app trên iPhone (AC-073 → AC-075; BR-019; API-007, API-016; SCR-004) | FR-021 | P0 | M | M1-01 | done |
|  | ↳ Xong: khóa ECDSA P-256 `extractable: false` tạo bằng WebCrypto, lưu IndexedDB (một khóa mỗi trình duyệt), gửi JWK khi đăng ký (cột `device_public_key` có sẵn), ký cùng challenge khi chấm; server kiểm (`lib/device-key.ts`) → `DEVICE_KEY_INVALID` "Thiết bị chưa được đăng ký trên máy này" + nút Đăng ký lại; gợi ý iPhone thêm vào MH chính (SCR-004). Cờ `REQUIRE_DEVICE_KEY` mặc định "0" (thiết bị cũ chưa có khóa); chưa bật mà gửi chữ ký sai vẫn bị từ chối. AC-073 → AC-075 đạt. **Còn:** bật cờ trên bản thật khi mọi người đã đăng ký lại; thử trên iPhone / Android thật (O-08) |  |  |  |  |  |
| M6-03 | Migration `selfies`; chụp selfie khi chấm vào đầu ngày, nén, upload trước transaction; từ chối camera → gắn cờ (AC-076 → AC-078; BR-020; API-016; SCR-002) | FR-022 | P0 | M | M2-02 | done |
|  | ↳ Xong: migration `selfies` (`expires_at` = now() + 60 ngày, CHECK, index ảnh còn sống), `lib/storage.ts` (S3 SDK v3, RustFS / MinIO path-style), bấm Chấm vào → camera trước (`capture="user"`) ngay trong cú chạm → nén ~200 KB (`selfie-client.ts`) → Wi-Fi → vân tay; server kiểm JPEG + kích thước, upload trước transaction, gắn `selfies` / cờ `selfie_missing` (không hộp — A-45); đóng camera → hỏi Chụp ảnh / Chấm không có ảnh; biên nhận "📷 Đã lưu ảnh" / "Thiếu selfie". Selfie chỉ bật khi đủ `S3_*`. AC-076 → AC-078 đạt. Local: RustFS trong Docker, bucket `fado-attendance-selfies`. **Còn:** thử camera trên iPhone / Android thật (O-08); storage + khóa riêng cho bản thật |  |  |  |  |  |
| M6-04 | HR xem selfie (presigned 5 phút) trong SCR-016 + cron xoá 60 ngày trên Coolify (AC-079, AC-080; BR-020; API-023, API-024) | FR-023 | P0 | S | M6-03 | done |
|  | ↳ Xong: API-023 `getSelfieUrl` (chỉ HR, URL 5 phút, "Ảnh đã hết hạn lưu"), nút "Xem ảnh" + badge "Thiếu selfie" trên SCR-016, API-024 `POST /api/cron/purge-selfies` (Bearer `CRON_SECRET` so sánh hằng thời gian; xoá ảnh quá hạn + object mồ côi > 24 giờ; `/api/cron` mở trong `proxy.ts`). AC-079, AC-080 đạt. **Còn:** tạo Scheduled Task trên Coolify (02:00 hằng ngày) khi deploy (M0-05) |  |  |  |  |  |

### Epic M9 — UC-015 / UC-016 / UC-017 Đơn từ & bảng công (**làm trước M7** — PO đổi thứ tự 14/11)

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M9-01 | Migration `leave_requests` (+ EXCLUDE); đơn nghỉ phép cả/nửa ngày, kiểm trùng chéo với công tác (AC-105 → AC-107; BR-025; API-030; SCR-008) | FR-033 | P0 | M | M3-02 | done |
|  | ↳ Làm luôn khung đơn dùng chung (trạng thái, hủy, HR duyệt / từ chối, SCR-008, SCR-012) vốn thuộc M7-01; M7-01 chỉ còn thêm loại đơn bù công |  |  |  |  |  |
| M9-07 | Migration `wfh_requests` (+ EXCLUDE); đơn làm việc tại nhà cả ngày / buổi sáng / buổi chiều, HR duyệt, không trùng buổi với đơn nghỉ; buổi WFH đã duyệt chấm không cần Wi-Fi văn phòng (vẫn Passkey + selfie); ngày WFH có hộp, tính công, chuỗi giữ không cộng (BR-033 mới — Spec Changes 14/11) | FR-033a | P0 | M | M9-01 | done |
|  | ↳ Xong 14/11 (M9-01 + M9-07): migration `20261114100000_leave_wfh_requests` (`request_status`, `day_part`, `leave_type`; CHECK nửa ngày một ngày, ≤ 32 ngày, lý do, từ chối có lý do, không tự duyệt; EXCLUDE trùng ngày cùng bảng); `features/requests` (tạo — khoá `users`, idempotency, phải có ngày làm việc, trùng buổi khác loại; hủy; HR duyệt / từ chối + nhật ký; hàng chờ, đơn của tôi); `computeDays` đọc đơn đã duyệt (P / P½, cờ `wfh`); chấm công: buổi WFH đã duyệt bỏ kiểm Wi-Fi (`assertCheckNetwork`), SCR-002 badge "WFH …"; SCR-008 `/requests` + `/requests/new`, SCR-012 `/hr/requests` (tab Chờ duyệt / Đã xử lý, số đếm menu). [Giả định] đơn nghỉ tạo lùi ≤ 30 ngày, đơn tạo trước ≤ 90 ngày, WFH chỉ từ hôm nay. AC-087 → AC-089, AC-105 → AC-107 đạt. **Chưa:** duyệt đơn ngày đã qua chưa trả mốc chuỗi ngay (trả ở lần chấm ra kế tiếp — M7-01 làm phần tính lại mốc khi duyệt); AC chính thức cho WFH chờ cập nhật BRD |  |  |  |  |  |
| M9-02 | Migration `business_trip_requests` (+ EXCLUDE); đơn công tác (AC-108; BR-026; API-031; SCR-008) | FR-034 | P0 | S | M9-01 | done |
|  | ↳ Xong 14/11: migration `20261114110000_trips_corrections_incidents` (`business_trip_requests` + CHECK + EXCLUDE); đơn công tác (nơi đến, mục đích, luôn cả ngày, tạo lùi ≤ 30 ngày [Giả định]) trùng chéo với nghỉ / WFH → `REQUEST_OVERLAP`; `approvedDayParts` trả `trip` → CT 1 công, chuỗi giữ, không điểm. AC-108 đạt |  |  |  |  |  |---
| M9-03 | Lịch công cá nhân theo tháng (AC-109; BR-008; API-041; SCR-007) | FR-035 | P0 | S | M3-02 | done |
|  | ↳ Xong 14/11: `features/attendance/timesheet.ts` (`myCalendar`), `engine/timesheet.ts` (`summarizeMonth` — cột tổng A.13, chỉ cộng ngày tới hôm nay); SCR-007 `/me/calendar?month=` lưới T2–CN ký hiệu + giờ vào, chú giải, chi tiết từng ngày + lối tắt "Tạo đơn bù công". Ngày trước lần chấm đầu tiên để trống. AC-109 đạt |  |  |  |  |  | done |
| M9-04 | Bảng công tháng cho HR + chi tiết ngày SCR-016 (AC-110, AC-111; BR-008, BR-032; API-042; SCR-015, SCR-016) | FR-036 | P0 | M | M9-03 | done |
|  | ↳ Xong 14/11: `timesheet()` (mọi người không `attendance_exempt`, lọc tên / email / mã NV), SCR-015 bảng hàng × ngày, T7/CN xám, cột tổng, ô → SCR-016; nhân viên → "Không có quyền". AC-110, AC-111 đạt |  |  |  |  |  | done |
| M9-05 | Xuất Excel 2 sheet theo Phụ lục A.13 (AC-112; API-043; SCR-015) | FR-037 | P0 | S | M9-04 | done |
|  | ↳ Xong 14/11: `exceljs` 4.4.0, `timesheet-excel.ts` (sheet "Bảng công" + "Chi tiết", dòng đầu ghi tháng + thời điểm xuất), API-043 `GET /api/timesheet/export?month=` (HR, 403 khác, ghi nhật ký), `DayResult.inSource/outSource` cho cột Nguồn. AC-112 đạt |  |  |  |  |  | done |

### Epic M7 — UC-010 / UC-011 / UC-012 Sửa sai (sau M9)

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M7-01 | Migration `correction_requests`; đơn bù công (khung duyệt / từ chối / hủy đã có từ M9-01), tính lại công và mốc chuỗi (AC-083 → AC-089; BR-001, BR-022, BR-027; API-029, API-032 → API-035; SCR-008, SCR-012) | FR-025, FR-026 | P0 | M | M9-01 | done |
|  | ↳ Xong 14/11: `correction_requests` (CHECK ít nhất một giờ, vào < ra, giờ VN 07:30–20:00 đúng ngày; một đơn chờ / ngày), `correctionError` (3 ngày làm việc — tính cả Thứ 7 từ 16/11, giờ chưa tới), duyệt → sự kiện CORRECTION + `voided_at` sự kiện cùng chiều; duyệt mọi loại đơn trả mốc chuỗi ngay (`payMilestones`). Form 4 loại đơn SCR-008, nút "Tạo đơn bù công" từ biên nhận lỗi / lịch công. AC-083 → AC-086 đạt. Ngày bù có lần vào thật giữ hộp quà đã cộng (BR-011 PO 13/11) |  |  |  |  |  | done |
| M7-02 | HR chấm hộ, lý do bắt buộc, cờ "không có máy phù hợp" (AC-090 → AC-093; BR-023; API-025; SCR-013) | FR-027 | P0 | S | M4-05 | done |
|  | ↳ Xong 14/11: `features/attendance/proxy.ts` (`proxyCheck` — giờ = now(), lý do bắt buộc, khoá người được chấm, hộp / dư công theo cờ; `setNoSuitableDevice`), SCR-013 chọn người (hiện giờ vào/ra hôm nay) + lý do gợi ý / khác + danh sách chấm hộ hôm nay + bật / tắt cờ; tự chấm hộ / tự đổi cờ → chặn + `.denied`. AC-090 → AC-093 đạt |  |  |  |  |  | done |
| M7-03 | Migration `incidents`, `incident_users`; khai báo sự cố + bù hàng loạt (AC-094, AC-095; BR-024; API-026; SCR-014) | FR-028 | P0 | S | M7-01 | done |
|  | ↳ Xong 14/11: `incidents` / `incident_users`, `createIncident` (lỗi theo trường, khoá users id tăng dần, bù vào cho người chưa vào / vào muộn hơn giờ bù, bù ra khi chưa có ra, ·SC), SCR-014 tab Sự cố. [Giả định] sự cố trong một ngày, lùi ≤ 31 ngày. AC-094, AC-095 đạt |  |  |  |  |  | done |
| M7-04 | Migration `error_reports`; nút "Báo lỗi chấm công" + HR xem (AC-096; API-027, API-028; SCR-009, SCR-014) | FR-029 | P0 | S | M2-02 | done |
|  | ↳ Xong 14/11: `error_reports`, "Báo lỗi chấm công" ở SCR-009 (hộp thoại; thông tin thiết bị + lỗi cuối app giữ trong localStorage; nút từ lỗi chấm công `/me?report=1`), SCR-014 tab Báo lỗi / Đã xử lý + số đếm menu. ≤ 10 báo lỗi / 24 giờ [Giả định]. AC-096 đạt |  |  |  |  |  | done |

### Epic M12 — Điều chỉnh sau dùng thử 14/11 (PO góp ý từ ảnh SCR-002 Thứ 7 14/11)

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M12-01 | Thứ 7 **14/11/2026** đã là ngày làm việc (trước: từ 16/11): `SATURDAY_WORK_FROM`, migration sửa CHECK `calendar_days`; dải 🔥 tuần 09/11 có Thứ 7 (BR-009 sửa) | FR-012, FR-011 | P0 | S | M3-03 | done |
|  | ↳ Xong 14/11: migration `20261114120000_work_schedules_one_out` (phần lịch). Câu "Hôm nay không phải ngày làm việc" ngày 14/11 hết hiện; chuỗi / hộp của lần chấm 14/11 đã ghi trước khi đổi không tính lại (hộp không mở bù) |  |  |  |  |  | done |
| M12-02 | Bảng `work_schedules` (theo ngày áp dụng, chỉ hôm nay trở đi) + SCR-023 "Giờ làm việc" cho HR: **khung chấm** (mặc định 07:30–20:00 — chỉ chấm trong khung, phút làm tính trong khung) tách khỏi **giờ làm theo quy định** (08:30–17:30, nghỉ trưa 12:00–13:00; vào ≤ giờ vào = Đúng giờ); engine `computeDay` / đơn bù công / sự cố dùng giờ của từng ngày; ngày trước 14/11 giữ bộ cũ (đúng giờ ≤ 09:00) để công cũ không đổi (BR-007, BR-008 sửa; API-055, API-056) | FR-011, FR-008 | P0 | M | M3-02 | done |
|  | ↳ Xong 14/11: migration `work_schedules_one_out` + `correction_window_by_schedule` (CHECK giờ bù công chỉ còn "đúng ngày") + `work_schedules_office_hours` (2 dòng seed: 01/01/2026 bộ cũ, 14/11/2026 bộ mới); `engine/work-minutes.ts` (`WorkRules`, `workRulesError`, `checkWindowError`, `defaultRulesFor`), `work-rules.ts` (`rulesResolver`, `saveWorkSchedule`, `deleteWorkSchedule` + nhật ký), SCR-023 `/hr/work-schedule` (form giờ, xem trước dải giờ, lịch sử, xoá bộ chưa áp dụng). SCR-002 hiện "Giờ làm 08:30–17:30 · chấm từ 07:30 đến 20:00" |  |  |  |  |  | done |
| M12-03 | Đi muộn tối đa **nửa buổi sáng**: vào sau hạn vào muộn (mặc định 10:15 = 08:30 + nửa của 08:30–12:00, HR đổi được) → mất buổi sáng, ở lại muộn không bù được, tối đa ½ công (đủ 4 tiếng) — chấm vào vẫn được ghi nhận; nút Chấm nhắc trước khi bấm, biên nhận / popup hộp quà nói rõ (BR-008 sửa) | FR-011 | P0 | S | M12-02 | done |
|  | ↳ Xong 14/11: `DayResult.tooLate`, `CheckReceipt.late/tooLate`, nhắc "Đã quá 10:15 — …" trên SCR-002. **PO xác nhận 14/11:** vào quá muộn không chặn chấm (người đến muộn vẫn có ½ công nếu làm đủ buổi chiều); nghỉ buổi sáng có đơn P½ thì tính như cũ |  |  |  |  |  | done |
| M12-04 | Chặn chấm lặp và ngoài giờ: đã chấm ra → **không chấm ra lần 2** (`ALREADY_CHECKED_OUT`, unique một phần `attendance_events_one_out_per_day`; dữ liệu cũ giữ lần ra cuối, lần trước đánh dấu thay thế); SCR-002 hiện "Đã chấm xong hôm nay" + lối tắt đơn bù công thay nút; chấm ngoài khung chấm → `OUTSIDE_CHECK_WINDOW` (nút khoá sẵn theo giờ); HR chấm hộ ra lần 2 cũng chặn (BR-006 sửa) | FR-008, FR-009, FR-027 | P0 | S | M12-02 | done |
|  | ↳ Xong 14/11: `assertKindAllowed`, `assertCheckWindow` (API-015 + kiểm lại trong API-016), `isOneOutPerDayViolation`. Bù công ra vẫn chạy (huỷ lần ra cũ rồi ghi lần mới trong cùng transaction) |  |  |  |  |  | done |
| M12-05 | Selfie **cả lúc vào và lúc ra** lưu RustFS (thay AC-078); camera chụp ngay trong app (`getUserMedia`, khung đặt mặt, xem lại → Dùng ảnh / Chụp lại) thay hộp chọn tệp — máy không mở được camera (HTTP, từ chối quyền, không có camera) → chọn / chụp ảnh từ máy hoặc chấm không có ảnh; lần ra thiếu ảnh chỉ gắn cờ (không ảnh hưởng hộp); HR xem ảnh từng lần ở SCR-016 (FR-022, FR-023) | FR-022, FR-023 | P0 | S | M6-03 | done |
|  | ↳ Xong 14/11: `components/selfie-camera.tsx`, `selfie-client.ts` (`captureVideoFrame`). Đã kiểm RustFS local: bucket `fado-attendance-selfies` tồn tại, trước đó **0 ảnh** (lần chấm 14/11 00:42 chọn "Chấm không có ảnh" vì máy tính mở hộp chọn tệp) |  |  |  |  |  | done |
| M12-06 | SCR-005 thêm tab **"Quy tắc chấm công"** sinh từ giờ làm việc đang áp dụng: thẻ giờ làm, dải giờ một ngày, 3 bước chấm, bảng ký hiệu + công, 6 ví dụ tính bằng chính `computeDay`, 8 tình huống (quên chấm, ra nhầm sớm, đến sau hạn muộn, quên máy, Wi-Fi lỗi, WFH, công tác, ngoài khung), điểm thưởng, dữ liệu ảnh; lối vào từ SCR-002 và SCR-009 | FR-024 | P1 | S | M12-02 | done |
|  | ↳ Xong 14/11: `features/policy/components/attendance-rules-guide.tsx`, `work-day-timeline.tsx` (dùng chung SCR-023), `/policy?tab=rules` (chưa đồng ý nội quy → mở tab Nội quy) |  |  |  |  |  | done |

### Epic M10 — UC-018 Đổi quà Solace *(mở rộng, Phase 4, T3 17/11 — cắt đầu tiên nếu trễ)*

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M10-01 | Migration `solace_items` + seed danh mục PROPOSAL Phụ lục B; giá điểm tính khi đọc; Admin quản lý, quầy cập nhật Còn/Tạm hết (AC-114; BR-029; API-047, API-048, API-051; SCR-010, SCR-021, SCR-022) | FR-039 | P1 | S | M4-06, O-07 | done |
|  | ↳ Xong 14/11: migration `20261114130000_solace` (`solace_items` + seed 55 món Phụ lục B, 6 món Tạm hết theo danh sách gốc, Tẩy đá phụ thu), `features/solace/engine.ts`, `catalog.ts`; SCR-010 danh mục nhóm theo giá điểm + tìm; SCR-021 thêm / sửa / ẩn món (xem trước giá điểm); Còn / Tạm hết ở SCR-021 và SCR-022. O-07 (người đứng quầy, giờ mở) vẫn chờ — phần mềm chạy được, vai trò Quầy Solace gán ở SCR-018. AC-114 đạt |  |  |  |  |  | done |
| M10-02 | Migration `redemptions`; phiếu QR 15 phút giữ điểm, quầy quét xác nhận, hết hạn trả điểm, ≤ 2 món/ngày (AC-115 → AC-119; BR-029; API-049, API-050; SCR-010, SCR-022) | FR-040 | P1 | M | M10-01 | done |
|  | ↳ Xong 14/11: `redemptions` (snapshot tên / giá / điểm, `qr_token` ngẫu nhiên, mã 6 số unique trong phiếu đang giữ, `local_date` generated, CHECK Đã giao ⇔ có người xác nhận, không tự xác nhận) + `point_transactions.redemption_id`; khả dụng = số dư − giữ (ví SCR-006, HR trừ tay cũng tính); phiếu QR SVG (`qrcode` 1.5.4) + đếm ngược + Huỷ phiếu [Giả định] + Tạo lại; quầy quét bằng camera sau (`jsqr` 1.4.0) hoặc gõ mã → xem → Đã giao; phiếu quá hạn đánh dấu khi gặp. AC-115 → AC-119 đạt |  |  |  |  |  | done |
| M10-03 | Migration `monthly_budgets`; báo cáo chi phí tháng + cảnh báo 80% / tạm dừng hộp (AC-120; BR-030; API-052, API-053; SCR-017, SCR-019) | FR-041 | P1 | S | M10-02 | done |
|  | ↳ Xong 14/11: `monthly_budgets` (CHECK > 0, ngày 1), `budget.ts` (`costReport` — điểm phát theo nguồn, điểm đã đổi theo ngày quầy xác nhận, chi phí × hệ số, món đổi nhiều; `boxPaused` cho `openBox`), SCR-017 tháng trước / sau, cảnh báo 80% / 100%, form ngân sách cho Admin ngay trên SCR-017 [thiết kế ghi SCR-019]. AC-120 đạt |  |  |  |  |  | done |

### Epic M11 — UAT & phát hành (Phase 5, T4 18/11 → 16:50)

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M11-01 | Chạy `pre-release-check`, UAT với từng role (Nhân viên, HR, Admin, Quầy Solace); so lệch công với máy cũ ≤ 1%, từ chối oan ≤ 2% (BRD 5.2) | — | P0 | S | M9-05 | todo |
| M11-02 | Phát hành chính thức tag `v1.0`, hướng dẫn ngắn cho nhân viên, HR, quầy | — | P0 | S | M11-01 | todo |

### Epic M8 — UC-014 Telegram *(mở rộng — **làm sau cùng**, sau phát hành; PO đổi thứ tự 14/11)*

| ID | Task | Feature | Priority | Size | Depends on | Status |
|---|---|---|---|---|---|---|
| M8-01 | Migration `telegram_links`, `telegram_link_codes`; kết nối bằng mã một lần, webhook có secret, /stop (AC-097 → AC-099; BR-028; API-044 → API-046; SCR-009) | FR-030 | P1 | S | M0-05 | todo |
| M8-02 | Biên nhận + lời chúc sau commit, timeout 3 s; nút "Không phải tôi" ký HMAC (AC-100 → AC-103; BR-028; API-045) | FR-031 | P1 | S | M8-01, M2-03 | todo |
| M8-03 | Tin chúc mừng mốc chuỗi, Jackpot, hạng (AC-104; BR-028) | FR-032 | P1 | S | M8-02, M4-05 | todo |
| M9-06 | *(mở rộng)* Telegram báo việc cho HR / quầy, nút mở app (AC-113; BR-028) | FR-038 | P1 | S | M8-01, M9-01 | todo |

## 4. Phase 2 (sau hạn, 19/11 → 30/11)

- **UC-019 — FR-042** Phát hiện bất thường (nhiều tài khoản một máy, chấm sát nhau, giờ quá đều, selfie trùng, chấm sau 20:00, Passkey đồng bộ dùng ở máy lạ) → hàng chờ HR, treo điểm ngày bị cờ.
- **UC-020 — FR-043** Màn hình cấu hình điểm trong giới hạn cứng.
- **UC-023 — FR-048** Phòng ban & quản lý trực tiếp duyệt đơn (cần vai trò `MANAGER`).
- **UC-024 — FR-049** Số dư phép năm (cần Q-06); **FR-050** Hạn dùng điểm 6 tháng.
- **UC-022 — FR-046** Nhắc quên chấm ra 19:30 qua Telegram (cần cron).

## 5. Phase 3

- **UC-021 — FR-044** Kiosk QR động cho 6 tầng; **FR-045** GPS phụ.
- **UC-022 — FR-047** Vinh danh trên nhóm Telegram (cần Q-20).
- So trùng selfie (một phần FR-042); IT chặn proxy/exit node, tách Wi-Fi (Q-21).

## 6. Idea Parking Lot (Ý tưởng chưa xếp giai đoạn)

| Idea | Proposed by | Rationale | Notes |
|---|---|---|---|
| Thông báo đẩy của PWA (Web Push) làm kênh dự phòng khi Telegram bị chặn | AI | R-07 | Chờ Product Owner xếp phase |
| Hàng đợi gửi lại tin Telegram (outbox) | AI | ADR-005 chấp nhận mất tin | Chỉ làm nếu mất tin nhiều |
| Read model bảng công nếu tính khi đọc vượt NFR-001 | AI | ADR-007 | Đo khi UAT |
| Nhập dữ liệu máy chấm công cũ (01/11 → ngày dùng app) để ngày công, chuỗi, hạng liền mạch: nguồn chấm mới "Nhập từ máy chấm công", script nhập theo `employee_code` (Q-25); ngày nhập không hộp điểm / dư công, mốc chuỗi đạt trước ngày dùng app không trả bù | PO (13/11) | Đổi cách chấm không làm gián đoạn chuỗi / hạng tháng 11 | Thay đổi phạm vi so với BRD. Cần HR xuất file từ máy + mã nhân viên khớp. Không tạo lần chấm "giả định" (sai bảng công, phát điểm không căn cứ). Chuỗi / hạng tự tính từ ngày nhập đầu tiên — không cần sửa thêm |

## 7. Session Log

| Session | Date | Work done | Commit |
|---|---|---|---|
| 0 | 2026-11-12 | Sinh tài liệu thiết kế từ BRD v1.0 (design-docs) | — |
| 1 | 2026-11-12 | init-project: dựng nền tảng (Next.js 16.4.6, shadcn, token, app shell, Fado SSO BFF + đăng nhập thử, RBAC, Prisma 7.10.1 + Supabase, users/user_roles, health, whoami-ip, Docker, CI, smoke test) | feat(init): nền tảng Fado Attendance |
| 2 | 2026-11-12 | M1-01: bảng devices + webauthn_challenges, API-006/007, SCR-004, badge success/warning/info/reward, test (authenticator giả lập + database) | feat(devices): đăng ký thiết bị bằng Passkey (M1-01) |
| 3 | 2026-11-12 | M1-02, M1-03 + phần database M0-07: audit_logs + trigger, device_exceptions, API-008 → API-013, SCR-011, số đếm menu HR, alert-dialog/textarea/label | feat(devices): HR duyệt thiết bị và ngoại lệ thiết bị (M1-02, M1-03) |
| 5 | 2026-11-12 | Đóng Epic M2 (PO chấp nhận); Epic M3: calendar_days + seed lễ 2026–2027, API-021/022, SCR-019 Lịch làm việc, engine/workday + engine/compute-day, trạng thái ngày trên SCR-002 / biên nhận, lib/db tự thay client cũ ở dev | feat(attendance): lịch làm việc và tính công ngày (M3) |
| 6 | 2026-11-12 | M0-04 done (GitHub). Epic M4: reward_rule_sets + point_transactions + greetings + reward_boxes (3 migration, seed v1 + câu chúc), engine rules/points/streak/greeting, openBox/settleDay trong API-016, SCR-003 hộp + chúc mừng, thẻ 🔥 SCR-002/006, ví SCR-006, SCR-016 điều chỉnh điểm, SCR-019 lời chúc + quy tắc, `pnpm rules:save` | feat(rewards): bốn tiêu chí vui — hộp điểm, dư công, chuỗi, ví (M4) |
| 7 | 2026-11-13 | Kiểm lại Epic M4 (lint, typecheck pass; test AC-054 quá 30 s do database dev ở xa, đạt khi nới thời gian). UX chấm công SCR-002 (M2-02, góp ý PO): chưa có thiết bị dùng được (chưa đăng ký / chờ duyệt / thu hồi / ngoại lệ hết hạn) → thẻ hướng dẫn thay nút Chấm (`device-setup-card.tsx`, trạng thái lấy chung `deviceState` với API-015); máy đang cầm không ký được Passkey (đổi máy, trình duyệt khác, bấm hủy) → popup nêu máy đã đăng ký + Thử lại / Đăng ký máy này, thay câu "Bạn đã hủy xác thực". Test database mới trong `tests/attendance.db.test.ts` (25/25 pass cùng calendar); trình duyệt: HR (chờ duyệt) thấy thẻ, employee (máy khác) thấy popup ở 375 px; đóng Epic M3, M4 (PO chấp nhận) | cùng commit M4 |
| 8 | 2026-11-13 | Epic M5: `engine/tier.ts` + `tier.ts` (`tierView`, `closeMonthIn`, `ensureMonthClosed` trong `getCurrentUser`), migration `month_closing` (`month_closings`, `monthly_tiers`, chỉ thêm), `computeDaysForUsers` / `firstDaysOf`, thẻ hạng SCR-006, `withTransaction` nhận `timeout`. Test: `tests/tier-engine.test.ts` (13), `tests/tier.db.test.ts` (5). PO chốt ngày bắt đầu = ngày chấm đầu tiên (`firstDayOf`, `firstDaysOf` — áp dụng cả chuỗi); nhập dữ liệu máy chấm công cũ vào Idea Parking Lot (chờ file HR). `vitest` testTimeout 120 s (database dev ở xa) | — |
| 9 | 2026-11-13 | Popup mở hộp quà (FR-014, góp ý PO): `gsap` + `@gsap/react`, `gift-box-overlay.tsx`, `today-box.tsx`, `box-seen.ts`; biên nhận chấm vào chỉ báo có hộp, nút "Mở hộp quà" mở popup sau biên nhận. Lint, typecheck, build pass | — |
| 10 | 2026-11-13 | PO đổi BR-010: mọi giờ chấm vào ngày làm việc đều có hộp (`boxSkipReason` bỏ điều kiện giờ); test AC-043 sửa theo quy tắc mới (49/49 test điểm thưởng pass). Mở hộp cho lần chấm 19:23 của Nhân viên Thử (database dev) để PO xem popup | — |
| 11 | 2026-11-13 | PO đổi BR-011: `openBox` cộng giao dịch BOX ngay (status Đã cộng), `settleDay` không huỷ hộp, chỉ cộng nốt hộp cũ còn Treo; popup hộp quà mở ngay sau chấm vào (`intro` giờ chấm + lời chúc); `TodayBox` chỉ còn nút "Mở hộp quà hôm nay"; huy hiệu Wi-Fi SCR-002 hiện trạng thái thật (`matchNetwork` lúc mở trang). 75/75 test chấm công, điểm, hạng pass | — |
| 12 | 2026-11-14 | Commit M5 (`11d8472`), đóng Epic M5. M6-01 nội quy & đồng ý (migration `policy`, SCR-005, chặn chấm / đăng ký thiết bị, Admin ban hành ở SCR-019). M6-02 khóa thiết bị bổ sung (WebCrypto + IndexedDB, `lib/device-key.ts`, cờ `REQUIRE_DEVICE_KEY`, gợi ý iPhone). Test: `policy.db` (3), `policy-content` (2), `device-key` (4), `attendance.db` +3 | — |
| 13 | 2026-11-14 | M6-03 selfie (migration `selfies`, `lib/storage.ts` S3 SDK + RustFS Docker local, camera trước khi chấm vào, nén ~200 KB, upload trước transaction, thiếu ảnh → không hộp), M6-04 HR xem ảnh (URL 5 phút) + cron xoá 60 ngày (`/api/cron/purge-selfies`). Dev: ngày làm bù 14/11 để PO thử hộp quà (đã xoá 14/11). Test `selfie.db` (4) | — |
| 14 | 2026-11-14 | Xoá ngày làm bù thử 14/11 (dev); bỏ nhãn "Sắp có" mục Nội quy (SCR-009). PO đổi: làm T2–T7 từ 16/11 (M3-03), thêm đơn WFH cả ngày / theo buổi (M9-07), thứ tự M9 trước M7, M8 sau cùng. M9-01 + M9-07: 2 migration, `features/requests`, SCR-008, SCR-012, chấm WFH ngoài Wi-Fi | — |
| 15 | 2026-11-14 | Epic M9 (M9-02 → M9-05) + Epic M7 (M7-01 → M7-04): migration `trips_corrections_incidents` (4 bảng + 2 cột FK `attendance_events`), khung đơn 4 loại, lịch công, bảng công + Excel (`exceljs`), chấm hộ, sự cố, báo lỗi. Test `corrections.test` (11), `corrections.db` (7). Dev: 1 đơn bù công thử của Nhân viên Thử ngày 13/11 đã duyệt (X·BC) | — |
| 17 | 2026-11-14 | Epic M10 đổi quà Solace: migration `solace` (3 bảng + cột `point_transactions.redemption_id`, seed 55 món), `features/solace` (engine, catalog, redemptions, budget, actions, 6 component), SCR-010 / SCR-017 / SCR-021 / SCR-022, `qrcode` + `jsqr`. Hộp điểm dừng khi vượt ngân sách + PAUSE_BOX. Test `solace` (4), `solace.db` (6). Dev: HR Thử +300 điểm cho Nhân viên Thử, 1 phiếu "Bánh giò & cà phê sữa" đã giao (Quầy Solace Thử). Sửa lưới 2 cột tràn ngang ở 375 px (SCR-021, SCR-022, SCR-023) | — |
| 16 | 2026-11-14 | Epic M12 (góp ý PO sau dùng thử): Thứ 7 14/11 là ngày làm việc; `work_schedules` + SCR-023 (khung chấm 07:30–20:00, giờ làm 08:30–17:30, hạn vào muộn 10:15); vào quá muộn tối đa ½ công; chặn chấm ra lần 2 + chặn ngoài khung; selfie vào + ra (camera trong app, RustFS); tab Quy tắc chấm công ở SCR-005. 3 migration (`work_schedules_one_out`, `correction_window_by_schedule`, `work_schedules_office_hours`). Test mới `work-rules.test` (10), `work-rules.db` (3). Sửa docs hỏng từ trước: 8 dòng "↳ Xong" M9 / M7 nằm đầu BACKLOG (task vẫn `todo`) và 6 ô Code / Test của AC-061 → AC-066 nằm đầu TRACEABILITY | — |
| 4 | 2026-11-12 | M0-07 SCR-020 + nhật ký đổi vai trò; đóng Epic M1; Epic M2: office_networks + attendance_events, API-015 → API-020, SCR-002 nút Chấm, SCR-003 biên nhận, SCR-019 mạng văn phòng, lib/time, engine/work-minutes | feat(attendance): chấm vào/ra bằng Passkey và IP văn phòng (M2), nhật ký thao tác (M0-07) |

## 8. Spec Changes

| Date | Change | Rationale | Decision |
|---|---|---|---|
| 2026-11-13 | BR-013 / BR-015 "ngày bắt đầu dùng app" = ngày của lần chấm đầu tiên (không dùng `users.first_seen_on` = ngày đăng nhập đầu) | Đăng nhập để đăng ký thiết bị, chờ HR duyệt mà chưa chấm được bị tính vắng → mất hạng cả tháng | PO chấp nhận 13/11 |
| 2026-11-13 | BR-010 / AC-043: **mọi giờ chấm vào đều có hộp quà** (bỏ điều kiện vào ≤ 09:00); giữ: ngày làm việc, tự chấm, một hộp mỗi ngày, trần 150/tháng | PO muốn đơn giản: chấm công xong là có popup hộp quà | PO quyết định 13/11. Đúng giờ vẫn được thưởng qua chuỗi, hạng. Chi phí hộp tăng (người đi muộn cũng có ~4,5 điểm/ngày, vẫn ≤ 150/tháng). BRD Baseline cần cập nhật BR-010, AC-043 ở lần sửa BRD sau |
| 2026-11-13 | BR-011 / AC-045 → AC-047: **bỏ điểm treo** — điểm hộp cộng vào ví ngay lúc chấm vào, ra thiếu giờ không mất; chấm vào có hộp → mở thẳng popup hộp quà (giờ chấm + lời chúc ở đầu popup), không qua biên nhận; thẻ Hôm nay bỏ dòng "Hộp …: +n · Treo …" | PO: hộp quà là quà của việc check-in, chấm xong nhận luôn | PO quyết định 13/11. Hộp cũ còn Treo được cộng ở lần chốt kế tiếp. BRD cần cập nhật BR-011, AC-045 → AC-047 |
| 2026-11-14 | BR-009: ngày làm việc **Thứ 2 – Thứ 7** (Thứ 7 làm cả ngày, khung giờ như ngày thường) từ **16/11/2026**; trước 16/11 giữ T2–T6 (chuỗi, hạng tháng 11 không tính lại). Ngày làm bù chỉ còn Chủ nhật; nghỉ bù được vào T2–T7 | Công ty làm T2–T7 | PO quyết định 14/11 (M3-03). BRD cần cập nhật BR-009, AC-037 (làm bù vào Chủ nhật) |
| 2026-11-14 | Thêm **đơn làm việc tại nhà (WFH)** cả ngày / buổi sáng / buổi chiều (BR-033 mới): HR duyệt (BR-001); không trùng buổi với đơn WFH / nghỉ khác đang chờ hoặc đã duyệt (sáng + chiều khác loại thì được); buổi WFH đã duyệt chấm bằng Passkey + selfie nhưng **không cần Wi-Fi văn phòng** (sáng = trước 12:00, chiều = từ 12:00); ngày WFH tính công theo giờ chấm như thường, **có hộp quà**, chuỗi 🔥 **giữ nhưng không cộng** (đúng giờ ở nhà không xác minh được) | Nhân viên làm tại nhà cần chấm công | PO quyết định 14/11 (M9-07). BRD cần thêm FR / BR / AC cho WFH |
| 2026-11-14 | Thứ tự làm: **M9 trước M7**, **M8 Telegram sau cùng** (sau phát hành). Khung đơn dùng chung làm ở M9-01 | PO ưu tiên đơn từ, lịch công, bảng công | PO quyết định 14/11 |
| 2026-11-14 | BR-009: Thứ 7 **14/11/2026** đã là ngày làm việc (sửa mốc 16/11 của M3-03) — M12-01 | PO: "hôm nay vẫn là ngày làm việc, từ Thứ 2 đến Thứ 7" | PO quyết định 14/11. Hộp quà / chuỗi của lần chấm 14/11 trước khi đổi không tính bù |
| 2026-11-14 | BR-007 / BR-008: tách **khung chấm 07:30–20:00** (chỉ chấm trong khung; trước đây chấm mọi giờ, ra sau 20:00 chỉ gắn cờ) khỏi **giờ làm theo quy định 08:30–17:30** (nghỉ trưa 12:00–13:00); **Đúng giờ = vào ≤ 08:30** (thay ≤ 09:00 của Q-01 / AC-028, từ 14/11; ngày trước giữ 09:00); HR đặt các mốc theo ngày áp dụng (SCR-023) — M12-02 | PO: 07:30–20:00 là khoảng chấm được, giờ đi làm theo quy định là 08:30–17:30; HR cần tự đặt giờ | PO quyết định 14/11. [Giả định] vẫn tính "đủ 8 tiếng" trong khung chấm (vào 08:00 ra 17:00 = đủ công) — không xét về sớm trước 17:30. BRD cần sửa BR-007, BR-008, Q-01, AC-028 → AC-031 |
| 2026-11-14 | BR-008: **đi muộn tối đa nửa buổi sáng** — vào sau hạn vào muộn (mặc định 10:15 = 08:30 + nửa của 08:30–12:00) mất buổi sáng, tối đa ½ công dù ở lại muộn — M12-03 | PO: "cho phép đi trễ nhưng không quá nửa ngày công buổi sáng" | PO yêu cầu 14/11; **PO xác nhận 14/11:** không chặn chấm vào sau hạn (vẫn có ½ công nếu làm đủ 4 tiếng buổi chiều); có đơn nghỉ phép nửa ngày thì tính P½ như cũ |
| 2026-11-14 | BR-006: **mỗi ngày một lần vào, một lần ra** — đã chấm ra thì không chấm ra lại (trước: ra nhiều lần lấy lần cuối); nhầm giờ ra → đơn bù công — M12-04 | PO: chặn nhấn check-out lại sau khi đã check-out | PO yêu cầu 14/11. Dữ liệu cũ: các lần ra trùng giữ lần cuối, lần trước đánh dấu thay thế (công không đổi). BRD cần sửa BR-006, AC-022 |
| 2026-11-14 | FR-022: **selfie cả lúc chấm ra** (thay AC-078 "chấm ra không cần ảnh"), lưu RustFS; camera chụp ngay trong app — M12-05 | PO: chưa thấy ảnh selfie lúc vào và lúc ra | PO yêu cầu 14/11. Lần ra thiếu ảnh chỉ gắn cờ, không ảnh hưởng hộp quà |
| 2026-11-14 | FR-024: SCR-005 thêm tab **Quy tắc chấm công & tính công** sinh tự động từ giờ làm việc — M12-06 | PO: quy tắc chấm / tính công nhiều tình huống cần ghi rõ ở mục Nội quy | PO yêu cầu 14/11. Nội quy HR viết (O-06) vẫn ở tab Nội quy & dữ liệu |

## 9. Open Questions

| ID | Question | Default assumption | Status |
|---|---|---|---|
| Q-17 | IP public tĩnh văn phòng (IPv4/IPv6); VPN công ty có đi ra bằng IP văn phòng không? | Không cấu hình được danh sách IP; chặn dùng thử 13/11 | Open |
| Q-22 | Ai duyệt thay cho Admin kiêm HR duy nhất? | Một thành viên BOD hoặc HR khác; tạm "duyệt khẩn" gắn cờ đỏ, ghi nhật ký, báo BOD | Open |
| Q-24 | Mọi tài khoản Fado SSO là nhân viên chấm công? | Có (A-44); Admin đánh dấu "Không chấm công" khi cần | Open |
| Q-25 | Mã nhân viên lấy từ đâu? | HR nhập ở SCR-018; trống thì cột Mã NV để trống | Open |
| Q-19 | Wi-Fi văn phòng và server truy cập được Telegram? | Có; nếu không, chỉ thông báo trong app | Open |
| Q-23 | Bảng công tháng 11: ghép thủ công máy cũ + app? | Ghép thủ công, không làm chức năng nhập | Open |
| Q-26 | Công ty có nghỉ Ngày Văn hóa Việt Nam 24/11/2026 (đã chốt cho CBCCVC) và lịch Tết 2027 như Bộ Nội vụ (04/02 → 10/02) không? | Có — đã seed; Admin xoá / sửa ở SCR-019 nếu khác | Open |
| Q-03 | Ai đứng quầy Solace, quầy mở giờ nào? | Chưa chạy được Phase 4 | Open |
| Q-04 | Số lần máy cũ lỗi/tháng, giờ HR sửa tay, tỉ lệ đi muộn hiện nay? | Không đo được BO | Open |
| Q-06 | Số ngày phép năm, các loại phép? | `LeaveType` tạm ANNUAL, SICK, UNPAID, OTHER (A-55); số dư sau hạn | Open |
| Q-13 | Có cần bảng xếp hạng? | Không làm | Open |
| Q-20 | Thành tích nào được vinh danh trên nhóm, ai duyệt câu chúc? | Chỉ làm sau hạn | Open |
| Q-21 | (Hoãn) IT chặn proxy/exit node, tách Wi-Fi nhân viên | Rủi ro L-02 chấp nhận | Open |
