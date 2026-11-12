---
title: TRACEABILITY — Fado Attendance
updated: 2026-11-12
baseline: "BRD.md v1.0 (Baseline), PROPOSAL.md v1.0 (Verified), PROJECT_CHARTER.md v1.0 (Approved)"
standard: FDVC-S05
---

# TRACEABILITY — Fado Attendance

> Ma trận sống. `BRD.md` §7.4 là ảnh chụp tại phiên bản BRD; file này là bản đang dùng. Cột chưa tới giai đoạn để `—`; cột đã tới giai đoạn mà trống là thiếu vết, phải xử lý. `design-docs` điền cột Design, Task; AI agent điền Code / PR, Test khi xong mỗi task.

## 1. Ma trận xuôi (REQ → … → Test)

Mỗi AC một dòng. Status: `Đề xuất` · `Đã thống nhất` · `Đã thiết kế` · `Đang làm` · `Đạt` · `Thay đổi` · `Hoãn` · `Bỏ`.

### 1.1 Module A — Nền tảng & tài khoản — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-01 | BO-01 | UC-001 | FR-001 | — | NFR-004 | AC-001 | API-001, users, SCR-001 | M0-03 | — | — | Đã thiết kế |
| REQ-01 | BO-01 | UC-001 | FR-001 | — | NFR-004 | AC-002 | API-001, users, SCR-001 | M0-03 | — | — | Đã thiết kế |
| REQ-01, REQ-02, REQ-15, REQ-28 | BO-01 | UC-001 | FR-002 | — | NFR-002, NFR-004 | AC-003 | API-002, API-003, API-004, users, user_roles, audit_logs, PER-014, SCR-018 | M0-03 | — | — | Đã thiết kế |
| REQ-01, REQ-02, REQ-15, REQ-28 | BO-01 | UC-001 | FR-002 | BR-032 | NFR-002, NFR-004 | AC-004 | API-002, API-003, API-004, users, user_roles, audit_logs, PER-014, SCR-018 | M0-03 | — | — | Đã thiết kế |
| REQ-03 | BO-01 | UC-001 | FR-003 | — | NFR-007 | AC-005 | SCR-002 | M0-06 | — | — | Đã thiết kế |
| REQ-03 | BO-01 | UC-001 | FR-003 | — | NFR-007 | AC-006 | SCR-002 | M0-06 | — | — | Đã thiết kế |
| REQ-17 | BO-03 | UC-009 | FR-004 | BR-017 | NFR-002 | AC-007 | API-005, audit_logs, PER-016, SCR-020 | M0-07 | `features/identity/audit.ts`, `audit-labels.ts`, SCR-020 `/admin/audit`, `lib/audit.ts` | `tests/audit.db.test.ts`, `tests/audit.test.ts` (pass); trình duyệt: lọc theo Nhân viên Thử thấy "Duyệt thiết bị · Chờ duyệt → Đang dùng" (pass) | Đạt |
| REQ-17 | BO-03 | UC-009 | FR-004 | BR-017 | NFR-002 | AC-008 | API-005, audit_logs, PER-016, SCR-020 | M0-07 | `features/identity/audit.ts`, `audit-labels.ts`, SCR-020 `/admin/audit`, `lib/audit.ts`, trigger ADR-014 | `tests/audit.db.test.ts` (pass: database chặn sửa/xoá; không có action sửa/xoá); SCR-020 không có nút sửa/xoá | Đạt |
| REQ-04 | BO-03 | UC-002 | FR-005 | — | NFR-002, NFR-007 | AC-009 | API-006, API-007, devices, webauthn_challenges, PER-002, SCR-004 | M1-01 | `features/devices`, `lib/webauthn`, migration `devices_webauthn` | `tests/devices-registration.test.ts`, `tests/devices-registration.db.test.ts` (pass); thử trên trình duyệt với authenticator giả lập (pass); **chưa thử iPhone/Android thật**; "HR thấy trong danh sách chờ" cần SCR-011 (M1-02) | Đang làm |
| REQ-04 | BO-03 | UC-002 | FR-005 | — | NFR-002, NFR-007 | AC-010 | API-006, API-007, devices, webauthn_challenges, PER-002, SCR-004 | M1-01 | `features/devices/labels.ts`, `features/devices/components/register-device.tsx` | `tests/devices-registration.test.ts` (pass); trình duyệt: hủy → "Bạn đã hủy đăng ký", không tạo thiết bị (pass) | Đạt |
| REQ-04, REQ-02 | BO-03 | UC-002 | FR-006 | — | NFR-002, NFR-007 | AC-011 | API-008, API-009, API-010, API-011, devices, audit_logs, PER-003, SCR-011 | M1-02 | `features/devices/review.ts`, `features/attendance/check.ts`, SCR-011 | `tests/devices-review.db.test.ts`, `tests/attendance.db.test.ts` (pass: duyệt xong C chấm vào được); trình duyệt: HR duyệt Admin Thử → chấm vào thành công (pass) | Đạt |
| REQ-04, REQ-02 | BO-03 | UC-002 | FR-006 | BR-002 | NFR-002, NFR-007 | AC-012 | API-008, API-009, API-010, API-011, devices, audit_logs, PER-003, SCR-011 | M1-02 | `features/devices/review.ts`, `features/attendance/check.ts` | `tests/devices-review.db.test.ts`, `tests/attendance.db.test.ts` (pass: máy A "Đã thu hồi", chấm bằng máy A → "Thiết bị đã bị thu hồi") | Đạt |
| REQ-04, REQ-02 | BO-03 | UC-002 | FR-006 | BR-001 | NFR-002, NFR-007 | AC-013 | API-008, API-009, API-010, API-011, devices, audit_logs, PER-003, SCR-011 | M1-02 | `features/devices/review.ts`, `review-actions.ts`, SCR-011 `/hr/devices`, `lib/audit.ts` | `tests/devices-review.db.test.ts` (pass); trình duyệt: báo "Không được tự duyệt cho chính mình", thiết bị giữ "Chờ duyệt", nhật ký có `device.approve.denied` (pass) | Đạt |
| REQ-04 | BO-01 | UC-002 | FR-007 | BR-018 | NFR-002, NFR-007 | AC-014 | API-012, API-013, device_exceptions, PER-004, SCR-011 | M1-03 | `features/devices/review.ts`, `features/attendance/check.ts` | `tests/devices-review.db.test.ts`, `tests/attendance.db.test.ts` (pass: chấm bằng ngoại lệ, nguồn DEVICE_EXCEPTION, biên nhận gắn nhãn "Ngoại lệ thiết bị") | Đạt |
| REQ-04 | BO-01 | UC-002 | FR-007 | BR-018 | NFR-002, NFR-007 | AC-015 | API-012, API-013, device_exceptions, PER-004, SCR-011 | M1-03 | `findActiveDeviceException`, `features/attendance/check.ts` | `tests/attendance.db.test.ts` (pass: hết hạn → "Ngoại lệ thiết bị đã hết hạn — đăng ký thiết bị hoặc liên hệ HR") | Đạt |
| REQ-35 | BO-03 | UC-002 | FR-021 | BR-019 | NFR-002, NFR-007 | AC-073 | API-007, API-016, devices, PER-002, SCR-004 | M6-02 | — | — | Đã thiết kế |
| REQ-35 | BO-03 | UC-002 | FR-021 | BR-019 | NFR-002, NFR-007 | AC-074 | API-007, API-016, devices, PER-002, SCR-004 | M6-02 | — | — | Đã thiết kế |
| REQ-35 | BO-03 | UC-002 | FR-021 | BR-019 | NFR-002, NFR-007 | AC-075 | API-007, API-016, devices, PER-002, SCR-004 | M6-02 | — | — | Đã thiết kế |
| REQ-36, REQ-08 | BO-03 | UC-002 | FR-024 | BR-021 | NFR-008 | AC-081 | API-014, policy_versions, policy_acceptances, PER-001, PER-015, SCR-005 | M6-01 | — | — | Đã thiết kế |
| REQ-36, REQ-08 | BO-03 | UC-002 | FR-024 | BR-021 | NFR-008 | AC-082 | API-014, policy_versions, policy_acceptances, PER-001, PER-015, SCR-005 | M6-01 | — | — | Đã thiết kế |

### 1.2 Module B — Chấm công — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-05 | BO-01, BO-03 | UC-003 | FR-008 | — | NFR-001, NFR-005, NFR-006 | AC-016 | API-015, API-016, API-017, attendance_events, webauthn_challenges, PER-001, SCR-002, SCR-003 | M2-02 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx` | `tests/attendance.db.test.ts` (pass); trình duyệt (authenticator giả lập): chấm vào → biên nhận giờ + lời chúc (pass, ~3 s ở dev). **Còn:** hộp điểm, chuỗi (M4-03, M4-05); đo ≤ 3 s trên điện thoại thật (NFR-001) | Đang làm |
| REQ-05 | BO-01, BO-03 | UC-003 | FR-008 | BR-003 | NFR-001, NFR-005, NFR-006 | AC-017 | API-015, API-016, API-017, attendance_events, webauthn_challenges, PER-001, SCR-002, SCR-003 | M2-02 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx` | `tests/attendance.db.test.ts` (pass); trình duyệt: "Thiết bị đang chờ HR duyệt" (pass) | Đạt |
| REQ-05 | BO-01, BO-03 | UC-003 | FR-008 | BR-004 | NFR-001, NFR-005, NFR-006 | AC-018 | API-015, API-016, API-017, attendance_events, webauthn_challenges, PER-001, SCR-002, SCR-003 | M2-02 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx`, `lib/webauthn.ts` | `tests/attendance.db.test.ts` (pass: gửi lại chữ ký → "Xác thực thất bại", không bản ghi mới; bộ đếm không tăng → từ chối) | Đạt |
| REQ-05 | BO-01, BO-03 | UC-003 | FR-008 | BR-006 | NFR-001, NFR-005, NFR-006 | AC-019 | API-015, API-016, API-017, attendance_events, webauthn_challenges, PER-001, SCR-002, SCR-003 | M2-02 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx`, migration `attendance` (unique một IN/ngày) | `tests/attendance.db.test.ts` (pass: "Bạn đã chấm vào lúc hh:mm", không ghi; database chặn 2 IN) | Đạt |
| REQ-05 | BO-01 | UC-004 | FR-009 | BR-007 | NFR-001, NFR-005, NFR-006 | AC-020 | API-015, API-016, attendance_events, PER-001, SCR-002, SCR-003 | M2-03 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx`, `features/attendance/engine/work-minutes.ts` | `tests/attendance.test.ts` (pass: 08:21–17:40 = 8 giờ 19 phút), `tests/attendance.db.test.ts` (pass); trình duyệt: biên nhận "Ra hh:mm · làm …" (pass) | Đạt |
| REQ-05 | BO-01 | UC-004 | FR-009 | — | NFR-001, NFR-005, NFR-006 | AC-021 | API-015, API-016, attendance_events, PER-001, SCR-002, SCR-003 | M2-03 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx` | `tests/attendance.db.test.ts` (pass: "Bạn chưa chấm vào hôm nay — tạo đơn bù công" + nút Tạo đơn bù công) | Đạt |
| REQ-05 | BO-01 | UC-004 | FR-009 | BR-006 | NFR-001, NFR-005, NFR-006 | AC-022 | API-015, API-016, attendance_events, PER-001, SCR-002, SCR-003 | M2-03 | `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx` | `tests/attendance.db.test.ts` (pass: ra lần 2 → giờ ra là lần cuối). **Còn:** điểm dư công bằng giao dịch chênh lệch (M4-04) | Đang làm |
| REQ-06, REQ-37 | BO-03 | UC-003, UC-004, UC-008 | FR-010 | BR-005 | NFR-002 | AC-023 | API-015, API-018, API-019, API-020, office_networks, PER-001, PER-015, SCR-002, SCR-019 | M2-01 | `features/attendance/networks.ts`, `lib/client-ip.ts`, SCR-019 `/admin/settings`, `features/attendance/check.ts`, `actions.ts`, `components/check-button.tsx` | `tests/attendance.db.test.ts` (pass: IP ngoài danh sách / không có IP → từ chối); trình duyệt: "Bạn chưa kết nối Wi-Fi Fado" (pass) | Đạt |
| REQ-06, REQ-37 | BO-03 | UC-003, UC-004, UC-008 | FR-010 | BR-005 | NFR-002 | AC-024 | API-015, API-018, API-019, API-020, office_networks, PER-001, PER-015, SCR-002, SCR-019 | M2-01 | `features/attendance/networks.ts`, `lib/client-ip.ts`, SCR-019 `/admin/settings` | `tests/attendance.db.test.ts` (pass: IP VPN trong danh sách chặn → từ chối) | Đạt |
| REQ-06, REQ-37 | BO-03 | UC-003, UC-004, UC-008 | FR-010 | BR-005 | NFR-002 | AC-025 | API-015, API-018, API-019, API-020, office_networks, PER-001, PER-015, SCR-002, SCR-019 | M2-01 | `lib/client-ip.ts` (ADR-010) | `tests/attendance.test.ts` (pass: header giả → dùng IP proxy gắn). **Còn:** kiểm `TRUSTED_PROXY_HOPS` trên bản deploy từ Wi-Fi văn phòng (T-02, M0-05) | Đang làm |
| REQ-06, REQ-37 | BO-03 | UC-003, UC-004, UC-008 | FR-010 | BR-005 | NFR-002 | AC-026 | API-015, API-018, API-019, API-020, office_networks, PER-001, PER-015, SCR-002, SCR-019 | M2-01 | `features/attendance/networks.ts`, `lib/client-ip.ts`, SCR-019 `/admin/settings` | `tests/attendance.db.test.ts` (pass: chấm từ 2001:db8:1:42::7 trong dải /48); trình duyệt: thêm ::1/128 → "Đang ở mạng văn phòng" (pass) | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-027 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 08:00–17:00 → 480, Đúng giờ, 1 công | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-028 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 09:00–18:00 → 480, Đúng giờ | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-029 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 09:05–18:10 → 485, Đi muộn, 1 công | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-007 | — | AC-030 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): vào 07:10 ghi 07:10, 480 phút, Đúng giờ | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-007 | — | AC-031 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 08:30–20:30 → 630, cờ Ra sau 20:00 | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-032 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 08:30–13:30 → 240, 0,5 công, ½ | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-033 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): 08:30–11:00 → 150 phút, 0 công | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-008 | — | AC-034 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx` | `tests/compute-day.test.ts` (pass): vào 08:20, hết ngày không ra → Thiếu chấm ra (trong ngày: Đang làm) | Đạt |
| REQ-10 | BO-01 | UC-005 | FR-011 | BR-031 | — | AC-035 | API-016, API-041, API-042, attendance_events, calendar_days, SCR-002, SCR-007, SCR-015 | M3-02 | `features/attendance/engine/compute-day.ts`, `engine/work-minutes.ts`, `check.ts` (`getTodayStatus`, biên nhận), SCR-002 `app/(employee)/page.tsx`, `lib/time.ts` | `tests/compute-day.test.ts` (pass): 01:21 UTC → 08:21 giờ VN, Đúng giờ; ngày cắt 00:00 giờ VN | Đạt |
| REQ-11 | BO-01 | UC-008 | FR-012 | BR-009 | — | AC-036 | API-021, API-022, calendar_days, PER-015, SCR-019 | M3-01 | `features/attendance/calendar.ts`, `engine/workday.ts`, `engine/compute-day.ts`, `actions.ts`, `components/calendar-days.tsx`, migration `calendar_days`, SCR-019 `/admin/settings` | `tests/compute-day.test.ts` (pass): 01/01/2027 trong lịch → Lễ (L), không phải Vắng; `tests/calendar.db.test.ts` (pass: seed có 01/01/2027, API-021/022 + nhật ký). **Còn:** "chuỗi giữ" → M4-05 | Đang làm |
| REQ-11 | BO-01 | UC-008 | FR-012 | BR-009 | — | AC-037 | API-021, API-022, calendar_days, PER-015, SCR-019 | M3-01 | `features/attendance/calendar.ts`, `engine/workday.ts`, `engine/compute-day.ts`, `actions.ts`, `components/calendar-days.tsx`, migration `calendar_days`, SCR-019 `/admin/settings` | `tests/compute-day.test.ts` (pass): Thứ 7 làm bù, 08:20–17:30 → ngày làm việc, Đúng giờ; `tests/calendar.db.test.ts` (pass: database chặn làm bù vào ngày thường) | Đạt |
| REQ-11 | BO-01 | UC-008 | FR-012 | BR-009 | — | AC-038 | API-021, API-022, calendar_days, PER-015, SCR-019 | M3-01 | `features/attendance/calendar.ts`, `engine/workday.ts`, `engine/compute-day.ts`, `actions.ts`, `components/calendar-days.tsx`, migration `calendar_days`, SCR-019 `/admin/settings`, `components/check-button.tsx` | `tests/compute-day.test.ts` (pass): Chủ nhật chấm 09:00 → ghi nhận, 0 công; `tests/calendar.db.test.ts` (pass: biên nhận `workday = false`); trình duyệt: SCR-002 "Hôm nay không phải ngày làm việc" (pass). **Còn:** "không hộp điểm" → M4-03 | Đang làm |
| REQ-08 | BO-03 | UC-003 | FR-022 | BR-020 | NFR-008 | AC-076 | API-016, selfies, PER-001, SCR-002 | M6-03 | — | — | Đã thiết kế |
| REQ-08 | BO-03 | UC-003 | FR-022 | BR-020 | NFR-008 | AC-077 | API-016, selfies, PER-001, SCR-002 | M6-03 | — | — | Đã thiết kế |
| REQ-08 | BO-03 | UC-003 | FR-022 | BR-020 | NFR-008 | AC-078 | API-016, selfies, PER-001, SCR-002 | M6-03 | — | — | Đã thiết kế |
| REQ-08 | BO-03 | UC-013 | FR-023 | BR-032 | NFR-008 | AC-079 | API-023, API-024, selfies, PER-009, SCR-016 | M6-04 | — | — | Đã thiết kế |
| REQ-08 | BO-03 | UC-013 | FR-023 | BR-020 | NFR-008 | AC-080 | API-023, API-024, selfies, PER-009, SCR-016 | M6-04 | — | — | Đã thiết kế |

### 1.3 Module C — Đơn từ & bảng công — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-13 | BO-01 | UC-010 | FR-025 | BR-022 | — | AC-083 | API-029, API-035, correction_requests, PER-005, SCR-008 | M7-01 | — | — | Đã thiết kế |
| REQ-13 | BO-01 | UC-010 | FR-025 | BR-022 | — | AC-084 | API-029, API-035, correction_requests, PER-005, SCR-008 | M7-01 | — | — | Đã thiết kế |
| REQ-13 | BO-01 | UC-010 | FR-025 | BR-022 | — | AC-085 | API-029, API-035, correction_requests, PER-005, SCR-008 | M7-01 | — | — | Đã thiết kế |
| REQ-13, REQ-12, REQ-14, REQ-02 | BO-02 | UC-010, UC-015, UC-016 | FR-026 | BR-027 | NFR-002 | AC-086 | API-032, API-033, API-034, attendance_events, audit_logs, PER-005, PER-006, SCR-008, SCR-012 | M7-01 | — | — | Đã thiết kế |
| REQ-13, REQ-12, REQ-14, REQ-02 | BO-02 | UC-010, UC-015, UC-016 | FR-026 | BR-027 | NFR-002 | AC-087 | API-032, API-033, API-034, attendance_events, audit_logs, PER-005, PER-006, SCR-008, SCR-012 | M7-01 | — | — | Đã thiết kế |
| REQ-13, REQ-12, REQ-14, REQ-02 | BO-02 | UC-010, UC-015, UC-016 | FR-026 | BR-001 | NFR-002 | AC-088 | API-032, API-033, API-034, attendance_events, audit_logs, PER-005, PER-006, SCR-008, SCR-012 | M7-01 | — | — | Đã thiết kế |
| REQ-13, REQ-12, REQ-14, REQ-02 | BO-02 | UC-010, UC-015, UC-016 | FR-026 | BR-027 | NFR-002 | AC-089 | API-032, API-033, API-034, attendance_events, audit_logs, PER-005, PER-006, SCR-008, SCR-012 | M7-01 | — | — | Đã thiết kế |
| REQ-28 | BO-01 | UC-011 | FR-027 | BR-023 | — | AC-090 | API-025, attendance_events, audit_logs, PER-007, SCR-013 | M7-02 | — | — | Đã thiết kế |
| REQ-28 | BO-01 | UC-011 | FR-027 | BR-023 | — | AC-091 | API-025, attendance_events, audit_logs, PER-007, SCR-013 | M7-02 | — | — | Đã thiết kế |
| REQ-28 | BO-01 | UC-011 | FR-027 | BR-023 | — | AC-092 | API-025, attendance_events, audit_logs, PER-007, SCR-013 | M7-02 | — | — | Đã thiết kế |
| REQ-28 | BO-01 | UC-011 | FR-027 | BR-001 | — | AC-093 | API-025, attendance_events, audit_logs, PER-007, SCR-013 | M7-02 | — | — | Đã thiết kế |
| REQ-39 | BO-01 | UC-012 | FR-028 | BR-024 | NFR-003 | AC-094 | API-026, incidents, incident_users, attendance_events, PER-008, SCR-014 | M7-03 | — | — | Đã thiết kế |
| REQ-39 | BO-01 | UC-012 | FR-028 | BR-024 | NFR-003 | AC-095 | API-026, incidents, incident_users, attendance_events, PER-008, SCR-014 | M7-03 | — | — | Đã thiết kế |
| REQ-39 | BO-01 | UC-012 | FR-029 | — | NFR-003 | AC-096 | API-027, API-028, error_reports, PER-020, SCR-009, SCR-014 | M7-04 | — | — | Đã thiết kế |
| REQ-12 | BO-02 | UC-015 | FR-033 | BR-025 | — | AC-105 | API-030, API-035, leave_requests, PER-005, SCR-008 | M9-01 | — | — | Đã thiết kế |
| REQ-12 | BO-02 | UC-015 | FR-033 | BR-025 | — | AC-106 | API-030, API-035, leave_requests, PER-005, SCR-008 | M9-01 | — | — | Đã thiết kế |
| REQ-12 | BO-02 | UC-015 | FR-033 | BR-025 | — | AC-107 | API-030, API-035, leave_requests, PER-005, SCR-008 | M9-01 | — | — | Đã thiết kế |
| REQ-14 | BO-02 | UC-016 | FR-034 | BR-026 | — | AC-108 | API-031, API-035, business_trip_requests, PER-005, SCR-008 | M9-02 | — | — | Đã thiết kế |
| REQ-15 | BO-01 | UC-017 | FR-035 | BR-008 | — | AC-109 | API-041, PER-010, SCR-007 | M9-03 | — | — | Đã thiết kế |
| REQ-15 | BO-02 | UC-017 | FR-036 | BR-008 | — | AC-110 | API-042, PER-011, SCR-015 | M9-04 | — | — | Đã thiết kế |
| REQ-15 | BO-02 | UC-017 | FR-036 | BR-032 | — | AC-111 | API-042, PER-011, SCR-015 | M9-04 | — | — | Đã thiết kế |
| REQ-15 | BO-02 | UC-017 | FR-037 | BR-008 | — | AC-112 | API-043, PER-011, SCR-015 | M9-05 | — | — | Đã thiết kế |

### 1.4 Module E — Hào hứng — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-18 | BO-05 | UC-003, UC-004, UC-008 | FR-013 | — | NFR-006 | AC-039 | API-016, API-038, API-039, greetings, PER-001, PER-015, SCR-003, SCR-019 | M4-02 | — | — | Đã thiết kế |
| REQ-18 | BO-05 | UC-003, UC-004, UC-008 | FR-013 | — | NFR-006 | AC-040 | API-016, API-038, API-039, greetings, PER-001, PER-015, SCR-003, SCR-019 | M4-02 | — | — | Đã thiết kế |
| REQ-18 | BO-05 | UC-003, UC-004, UC-008 | FR-013 | — | NFR-006 | AC-041 | API-016, API-038, API-039, greetings, PER-001, PER-015, SCR-003, SCR-019 | M4-02 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-010 | — | AC-042 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-010 | — | AC-043 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-010 | — | AC-044 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-010 | — | AC-045 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-011 | — | AC-046 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-19 | BO-04, BO-05 | UC-003 | FR-014 | BR-011 | — | AC-047 | API-016, reward_boxes, point_transactions, PER-001, SCR-003 | M4-03 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-048 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-049 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-050 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-051 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-052 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-20 | BO-05 | UC-004 | FR-015 | BR-012 | — | AC-053 | API-016, point_transactions, PER-001, SCR-003 | M4-04 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-014 | — | AC-054 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-013 | — | AC-055 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-013 | — | AC-056 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-013 | — | AC-057 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-013 | — | AC-058 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-014 | — | AC-059 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-21 | BO-04 | UC-005, UC-007 | FR-016 | BR-014 | — | AC-060 | API-016, API-017, API-036, point_transactions, PER-012, SCR-002, SCR-006 | M4-05 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-005, UC-007 | FR-017 | BR-015 | — | AC-061 | API-017, API-036, PER-012, SCR-006 | M5-01 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-005, UC-007 | FR-017 | BR-015 | — | AC-062 | API-017, API-036, PER-012, SCR-006 | M5-01 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-006 | FR-018 | BR-015 | — | AC-063 | month_closings, monthly_tiers, point_transactions, SCR-006 | M5-02 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-006 | FR-018 | BR-015 | — | AC-064 | month_closings, monthly_tiers, point_transactions, SCR-006 | M5-02 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-006 | FR-018 | BR-015 | — | AC-065 | month_closings, monthly_tiers, point_transactions, SCR-006 | M5-02 | — | — | Đã thiết kế |
| REQ-22 | BO-04 | UC-006 | FR-018 | BR-015 | — | AC-066 | month_closings, monthly_tiers, point_transactions, SCR-006 | M5-02 | — | — | Đã thiết kế |
| REQ-23 | BO-05, BO-06 | UC-007 | FR-019 | BR-017 | NFR-005 | AC-067 | API-036, API-040, point_transactions, PER-012, PER-013, SCR-006, SCR-016 | M4-06 | — | — | Đã thiết kế |
| REQ-23 | BO-05, BO-06 | UC-007 | FR-019 | BR-032 | NFR-005 | AC-068 | API-036, API-040, point_transactions, PER-012, PER-013, SCR-006, SCR-016 | M4-06 | — | — | Đã thiết kế |
| REQ-24 | BO-06 | UC-008 | FR-020 | BR-016 | — | AC-069 | API-037, reward_rule_sets, PER-015, SCR-019 | M4-01 | — | — | Đã thiết kế |
| REQ-24 | BO-06 | UC-008 | FR-020 | BR-016 | — | AC-070 | API-037, reward_rule_sets, PER-015, SCR-019 | M4-01 | — | — | Đã thiết kế |
| REQ-24 | BO-06 | UC-008 | FR-020 | BR-016 | — | AC-071 | API-037, reward_rule_sets, PER-015, SCR-019 | M4-01 | — | — | Đã thiết kế |
| REQ-24 | BO-06 | UC-008 | FR-020 | BR-016 | — | AC-072 | API-037, reward_rule_sets, PER-015, SCR-019 | M4-01 | — | — | Đã thiết kế |

### 1.5 Module G — Telegram (mở rộng) — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-29 | BO-05 | UC-014 | FR-030 | BR-028 | NFR-008 | AC-097 | API-044, API-045, API-046, telegram_link_codes, telegram_links, PER-021, SCR-009 | M8-01 | — | — | Đã thiết kế |
| REQ-29 | BO-05 | UC-014 | FR-030 | BR-028 | NFR-008 | AC-098 | API-044, API-045, API-046, telegram_link_codes, telegram_links, PER-021, SCR-009 | M8-01 | — | — | Đã thiết kế |
| REQ-29 | BO-05 | UC-014 | FR-030 | BR-028 | NFR-008 | AC-099 | API-044, API-045, API-046, telegram_link_codes, telegram_links, PER-021, SCR-009 | M8-01 | — | — | Đã thiết kế |
| REQ-30 | BO-03, BO-05 | UC-014 | FR-031 | BR-028 | — | AC-100 | API-045, API-016, telegram_links, attendance_events, error_reports, PER-021 | M8-02 | — | — | Đã thiết kế |
| REQ-30 | BO-03, BO-05 | UC-014 | FR-031 | BR-028 | — | AC-101 | API-045, API-016, telegram_links, attendance_events, error_reports, PER-021 | M8-02 | — | — | Đã thiết kế |
| REQ-30 | BO-03, BO-05 | UC-014 | FR-031 | — | — | AC-102 | API-045, API-016, telegram_links, attendance_events, error_reports, PER-021 | M8-02 | — | — | Đã thiết kế |
| REQ-30 | BO-03, BO-05 | UC-014 | FR-031 | BR-028 | — | AC-103 | API-045, API-016, telegram_links, attendance_events, error_reports, PER-021 | M8-02 | — | — | Đã thiết kế |
| REQ-31 | BO-05 | UC-014 | FR-032 | BR-028 | — | AC-104 | telegram_links, PER-021 | M8-03 | — | — | Đã thiết kế |
| REQ-33 | BO-02 | UC-014 | FR-038 | BR-028 | — | AC-113 | telegram_links, user_roles, PER-021 | M9-06 | — | — | Đã thiết kế |

### 1.6 Module F — Đổi quà Solace (mở rộng) — trong hạn

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-25 | BO-06 | UC-018 | FR-039 | BR-029 | — | AC-114 | API-047, API-048, API-051, solace_items, PER-017, PER-018, SCR-010, SCR-021, SCR-022 | M10-01 | — | — | Đã thiết kế |
| REQ-26 | BO-05 | UC-018 | FR-040 | BR-029 | NFR-005 | AC-115 | API-049, API-050, redemptions, point_transactions, PER-018, SCR-010, SCR-022 | M10-02 | — | — | Đã thiết kế |
| REQ-26 | BO-05 | UC-018 | FR-040 | BR-029 | NFR-005 | AC-116 | API-049, API-050, redemptions, point_transactions, PER-018, SCR-010, SCR-022 | M10-02 | — | — | Đã thiết kế |
| REQ-26 | BO-05 | UC-018 | FR-040 | BR-029 | NFR-005 | AC-117 | API-049, API-050, redemptions, point_transactions, PER-018, SCR-010, SCR-022 | M10-02 | — | — | Đã thiết kế |
| REQ-26 | BO-05 | UC-018 | FR-040 | BR-029 | NFR-005 | AC-118 | API-049, API-050, redemptions, point_transactions, PER-018, SCR-010, SCR-022 | M10-02 | — | — | Đã thiết kế |
| REQ-26 | BO-05 | UC-018 | FR-040 | BR-029 | NFR-005 | AC-119 | API-049, API-050, redemptions, point_transactions, PER-018, SCR-010, SCR-022 | M10-02 | — | — | Đã thiết kế |
| REQ-27 | BO-06 | UC-018 | FR-041 | BR-030 | — | AC-120 | API-052, API-053, monthly_budgets, PER-019, PER-015, SCR-017, SCR-019 | M10-03 | — | — | Đã thiết kế |

### 1.7 Sau hạn (19/11 → …)

| REQ | BO | UC | FR | BR | NFR | AC | Design | Task | Code / PR | Test | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| REQ-16 | BO-03 | UC-019 | FR-042 | — | — | AC-121 | — | — | — | — | Đã thống nhất |
| REQ-24 | BO-06 | UC-020 | FR-043 | BR-016 | — | AC-122 | — | — | — | — | Đã thống nhất |
| REQ-07 | BO-03 | UC-021 | FR-044 | — | — | AC-123 | — | — | — | — | Đã thống nhất |
| REQ-09 | BO-03 | UC-021 | FR-045 | — | — | AC-124 | — | — | — | — | Đã thống nhất |
| REQ-32 | BO-01 | UC-022 | FR-046 | BR-028 | — | AC-125 | — | — | — | — | Đã thống nhất |
| REQ-34 | BO-05 | UC-022 | FR-047 | BR-028 | — | AC-126 | — | — | — | — | Đã thống nhất |
| REQ-38 | BO-02 | UC-023 | FR-048 | BR-001 | — | AC-127 | — | — | — | — | Đã thống nhất |
| REQ-12 | BO-02 | UC-024 | FR-049 | BR-025 | — | AC-128 | — | — | — | — | Đã thống nhất |
| REQ-23 | BO-06 | UC-024 | FR-050 | BR-017 | NFR-005 | AC-129 | — | — | — | — | Đã thống nhất |

## 2. Ma trận ngược (thành phần không có ID nguồn)

| Thành phần | Loại | ID nguồn | Kết luận |
|---|---|---|---|
| `audit_logs` | Bảng | NFR-002, FR-004 | Có nguồn |
| `webauthn_challenges` | Bảng | FR-005, FR-008, FR-009 (BR-004) | Có nguồn |
| `lib/client-ip` | Thành phần | FR-010, NFR-002 (ADR-010) | Có nguồn |
| `GET /api/health` (API-054) | API | NFR-003 | Có nguồn |
| Cron `purge-selfies` (API-024) | API | FR-023, NFR-008 | Có nguồn |

## 3. Lịch sử thay đổi và phân tích tác động

| Ngày | Thay đổi | Loại | ID nguồn | Kiểu vết | Đặc tả bị tác động | Việc phải làm | Người duyệt | Phiên bản |
|---|---|---|---|---|---|---|---|---|
| 2026-11-12 | Tạo ma trận từ BRD v0.1 | — | — | — | — | — | — | BRD 0.1 |
| 2026-11-12 | Phê duyệt BRD v1.0 (Baseline), Charter v1.0 (Approved) | — | — | — | Toàn bộ 129 AC → Đã thống nhất | Chạy design-docs | Nguyễn Minh Thuận | BRD 1.0 |
| 2026-11-12 | Sinh tài liệu thiết kế từ BRD v1.0 (SYSTEM_DESIGN 1.0, STYLE_DESIGN 0.1, BACKLOG) | — | — | Refinement | 120 AC trong hạn → cột Design, Task; Status Đã thiết kế | Technical Supporter duyệt SYSTEM_DESIGN; chạy init-project | Nguyễn Minh Thuận | SYSTEM_DESIGN 1.0 |

## 4. Tóm tắt coverage

| Chỉ số | Số lượng |
|---|---|
| REQ tổng / có FR hoặc NFR | 39 / 39 |
| REQ có FR trong hạn (Phase 0–5) | 33 |
| REQ của Phase 0–1 / có FR | 19 / 19 |
| FR / có AC | 50 / 50 |
| BR / có AC | 32 / 32 |
| AC trong hạn / có Design + Task | 120 / 120 |
| AC / có test Pass | 26 / 129 (AC-007, 008, 010 → 015, 017 → 021, 023, 024, 026 → 035, 037) |
| Ô trống cần xử lý | Không có |
