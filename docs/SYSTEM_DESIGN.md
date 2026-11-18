---
project: "Fado Attendance (Ứng dụng chấm công vui vẻ)"
doc: SYSTEM_DESIGN
version: "1.8"
status: "Approved"
scale: "L"
users_scope: "Internal"
doc_mode: "single"
owner: "Nguyễn Minh Thuận (Technical Supporter)"
author: "design-docs"
source_brd: "BRD.md v1.3 — v1.0 duyệt 2026-11-12; v1.1 bỏ chấm hộ, v1.2 manager duyệt đơn, v1.3 vai trò / onboarding / chốt công 2026-11-16 (Nguyễn Minh Thuận)"
created: "2026-11-12"
updated: "2026-11-18"
language: "vi"
template: "FDVC-T04 v2.1 — Thuan, 2026-11-11"
standard: FDVC-S06
---

# SYSTEM DESIGN SPECIFICATION — Fado Attendance

**Tài liệu liên quan:** `BRD.md` (yêu cầu, baseline, chỉ đọc) · `STYLE_DESIGN.md` (UI/UX) · `BACKLOG.md` (kế hoạch) · `TRACEABILITY.md` (truy vết sống)

> Phạm vi đặc tả chi tiết: mọi FR **trong hạn 1 tuần** (Phase 0–5, gồm mục tiêu mở rộng 2+, 3+, 4: FR-001 → FR-041). FR "Sau hạn" (FR-042 → FR-050) chỉ ở §1.1 và `BACKLOG.md` §4–5.

---

## 1. SYSTEM ARCHITECTURE — KIẾN TRÚC HỆ THỐNG

### 1.1 System Overview

- **Purpose:** web app PWA nội bộ để nhân viên Fado chấm công khó gian lận và có động lực đúng giờ, HR tự có bảng công — BO-01 → BO-06.
- **System Context:** Nhân viên (điện thoại), HR, Admin, Nhân viên quầy Solace; Fado SSO (đăng nhập); storage nội bộ S3-compatible (selfie); Telegram Bot API (thông báo, mở rộng); máy chấm công cũ chạy song song, **không tích hợp**.
- **System Scope:** trong hạn gồm UC-001 → UC-018, MOD-00 → MOD-07, FR-001 → FR-041.
  - **Ngoài phạm vi (BRD 1.5):** đối chiếu khuôn mặt 1:1, thử thách liveness; tính công Thứ 7, Chủ nhật, ngày lễ; app trên cửa hàng ứng dụng; **chấm công qua Telegram** (bot hoặc Mini App); trả thêm tiền khi đổi quà thiếu điểm; dư công cộng dồn bù ngày thiếu.
  - **Phase sau (BRD 1.5):** phát hiện bất thường (FR-042), màn hình cấu hình điểm (FR-043), kiosk QR (FR-044), GPS phụ (FR-045), nhắc nhở và vinh danh nhóm Telegram (FR-046, FR-047), phòng ban, quản lý xem công của nhóm (phần sau hạn của FR-048), số dư phép năm (FR-049), hạn dùng điểm (FR-050), so trùng selfie, chặn proxy/tách Wi-Fi (IT).

```mermaid
flowchart LR
  NV["Nhân viên (điện thoại, Wi-Fi văn phòng)"] --> SYS["Fado Attendance\nattendance.fadoai.com"]
  HR["HR"] --> SYS
  AD["Admin hệ thống"] --> SYS
  QS["Nhân viên quầy Solace"] --> SYS
  SYS <--> IDP["Fado SSO"]
  SYS --> S3["Storage nội bộ (selfie)"]
  SYS <--> TG["Telegram Bot API (mở rộng)"]
```

### 1.2 Architecture Design

| Item | Design |
|---|---|
| Architecture principles | Kiểm quyền và mọi quy tắc ở server (BR-032); một nguồn sự thật cho mỗi dữ liệu — trạng thái ngày, chuỗi, hạng, số dư **tính khi đọc** từ dữ liệu gốc (ADR-007); mọi ghi điểm qua sổ cái chỉ thêm (ADR-008); không gọi bên ngoài trong transaction; giải pháp đơn giản nhất đạt AC |
| Architectural style & patterns | Modular monolith Next.js full-stack · BFF cho Fado SSO · Server Actions cho thao tác ghi từ giao diện · Route Handlers cho webhook Telegram, xuất Excel, cron, healthcheck · truy cập dữ liệu qua Prisma · module tính toán thuần (`features/attendance/engine`, `features/rewards/engine`) không phụ thuộc database để test theo AC |

**System Architecture Diagram**

```
[PWA trên điện thoại / trình duyệt máy tính]
        │  HTTPS (attendance.fadoai.com, Traefik của Coolify gắn X-Forwarded-For)
        ▼
[Next.js: UI (Server Components) + Server Actions + Route Handlers]
   ├─ lib/auth (Fado SSO BFF), lib/rbac, lib/client-ip, lib/webauthn
   ├─ features/* (MOD-00 → MOD-07)
   ├─→ [PostgreSQL]  (Prisma)
   ├─→ [RustFS / S3] (selfie)
   └─→ [Telegram Bot API] (sau commit, best-effort)
[Coolify scheduled task] → POST /api/cron/purge-selfies (hằng ngày)
```

**Component / Module Architecture**

| Component | Responsibility | Depends on |
|---|---|---|
| `app/` — presentation | Route, layout (app nhân viên mobile-first; khu HR/Admin), gọi vào `features/` | `features/*` |
| `features/identity` (MOD-00) | Hồ sơ người dùng, vai trò, nhật ký | `lib/db`, `lib/auth` |
| `features/devices` (MOD-01) | Passkey, khóa thiết bị bổ sung, duyệt thiết bị, ngoại lệ, nội quy | `lib/webauthn`, MOD-00 |
| `features/attendance` (MOD-02) | Chấm vào/ra, IP, lịch, tính công (engine), selfie, sự cố, báo lỗi | MOD-01, MOD-03 (đơn đã duyệt), `lib/client-ip`, `lib/storage` |
| `features/requests` (MOD-03) | Đơn bù công, nghỉ phép, công tác; duyệt | MOD-00, MOD-02 |
| `features/rewards` (MOD-04) | Lời chúc, hộp điểm, dư công, chuỗi, hạng, sổ cái, quy tắc + giới hạn cứng | MOD-02 (kết quả ngày) |
| `features/timesheet` (MOD-05) | Lịch công cá nhân, bảng công, Excel | MOD-02, MOD-03 |
| `features/notifications` (MOD-06) | Liên kết Telegram, gửi tin, webhook | MOD-00; được MOD-02/03/04/07 gọi sau commit |
| `features/solace` (MOD-07) | Danh mục, phiếu đổi quà, báo cáo chi phí, ngân sách | MOD-04 (sổ cái) |
| `lib/auth`, `lib/rbac` | Phiên, `requireUser()`, `requireRole()`, `scopeWhere()`, `assertNotSelf()` (BR-001) | Fado SSO |
| `lib/client-ip` | Lấy IP thật theo số hop proxy tin cậy (ADR-010) | — |
| `lib/webauthn` | Bao SimpleWebAuthn, RP ID `attendance.fadoai.com` | — |

### 1.3 Technology Stack

| Layer | Choice | Version | Rationale |
|---|---|---|---|
| Frontend | Next.js (App Router), React, shadcn/ui (Base UI, Tailwind CSS 4), font Inter, icon lucide; PWA manifest | next 16.4.6, react 19.3.0, tailwindcss 4.3.3, shadcn 4.23.0 (base-nova, @base-ui/react 1.9.0), lucide-react 1.72.0, next-themes 0.4.6 | Chuẩn công ty; REQ-03 |
| Backend | Next.js Server Actions, Route Handlers (Node.js runtime) | next 16.4.6 (Node.js 24 LTS) | Một codebase full-stack |
| Database | PostgreSQL (dev: Neon serverless, ap-southeast-1 — từ 18/11, thay Supabase; prod: Coolify), Prisma ORM | prisma / @prisma/client / @prisma/adapter-pg 7.10.1 (latest 8.0.0-rc — không dùng) | Chuẩn công ty; BRD 4.2 |
| Authentication | Fado SSO (OIDC, BFF) + Passkey (WebAuthn) gắn thiết bị, ký mỗi lần chấm | — | BRD 4.2; ADR-003 |
| File storage | RustFS (S3-compatible) cho selfie | — | BRD 4.2; ADR-004 |
| Frameworks & libraries | zod, @simplewebauthn/server + /browser, @aws-sdk/client-s3, exceljs, date-fns + @date-fns/tz, qrcode, thư viện quét QR (Phase 4), sonner — đầy đủ ở ADR-001 | — | — |

**Version management:** dùng bản stable mới nhất tại thời điểm dựng; không dùng pre-release; không tự nâng major version; khoá phiên bản bằng `pnpm-lock.yaml`.

### 1.4 Infrastructure Architecture

| Environment | Purpose | Hosting | Database | File storage | URL |
|---|---|---|---|---|---|
| Development | Phát triển ở máy | `pnpm dev` | Neon (PostgreSQL 18, Singapore): app qua pooled connection, Prisma CLI qua direct connection | Bucket dev | `http://localhost:3000` (WebAuthn cho phép `localhost`) |
| Staging | Không dùng — dự án nội bộ, hạn 1 tuần; dùng thử trực tiếp trên Production với 5–10 người (BRD 5.2) | — | — | — | — |
| Production | Người dùng thật, kể cả dùng thử từ 13/11 | Coolify (skill `deploy-coolify`) | PostgreSQL trên Coolify | RustFS trên Coolify | `https://attendance.fadoai.com` (C-03, cố định) |

- **Deployment architecture:** Docker image build từ repo GitLab; `docker/entrypoint.sh` chạy migration trước khi khởi động; **deploy khung ngay Phase 0** để kiểm IP thật từ Wi-Fi văn phòng (R-02); phát hành chính thức tag `v1.0` sau `pre-release-check` (18/11).
- **Scheduled task (Coolify):** hằng ngày 02:00 gọi `POST /api/cron/purge-selfies` với header `Authorization: Bearer $CRON_SECRET` (ADR-012).
- **Environment variables** (chỉ tên): `DATABASE_URL`, `DIRECT_URL` (chỉ dev Neon — kết nối trực tiếp cho Prisma CLI vì pooler PgBouncer không giữ advisory lock của migrate; không đặt thì CLI dùng `DATABASE_URL`), `SESSION_SECRET`, `AUTH_*` (Fado SSO), `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`, `TRUSTED_PROXY_HOPS`, `S3_ENDPOINT`, `S3_BUCKET_SELFIE`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_CALLBACK_HMAC_SECRET`, `CRON_SECRET`, `ADMIN_EMAILS`, `APP_TIMEZONE=Asia/Ho_Chi_Minh`.

### 1.5 Source Code Organization

- **Repository structure:** một repo GitLab chứa code và `docs/`.
- **Folder structure:** (init-project, 2026-11-12)
  - `app/(employee)/` — app nhân viên mobile-first, thanh điều hướng dưới: `/` (SCR-002), `/rewards`, `/rewards/solace`, `/requests`, `/me`, `/me/device`, `/me/calendar`, `/policy`
  - `app/(back-office)/` — khu quản lý có sidebar: `/hr/*`, `/admin/*`, `/solace/counter`
  - `app/login`, `app/forbidden`, `app/api/auth/{login,callback,logout,dev-login}`, `app/api/health`, `app/api/whoami-ip`; `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx`
  - `components/ui/` (shadcn), `components/` (app-sidebar, bottom-nav, coming-soon, theme-provider, theme-switch)
  - `features/<module>/` — 8 module MOD-00 → MOD-07 (README mô tả phạm vi); `features/identity/` đã có `setUserRoles`, `listUsers`
  - `lib/` — `env`, `db`, `transaction` (`withTransaction`, `lockUser`), `errors`, `auth`, `rbac`, `session`, `oidc`, `client-ip`, `navigation`; `lib/generated/prisma` (sinh tự động, không lên git)
  - `prisma/` — `schema.prisma` (users, user_roles), `migrations/`, `seed.ts`; `prisma.config.ts`
  - `proxy.ts`, `Dockerfile`, `docker/entrypoint.sh`, `.gitlab-ci.yml`, `vitest.config.ts`, `tests/`
- **Package layout per module:** `features/<module>/`: `actions.ts`, `queries.ts`, `schema.ts` (zod), `engine/` (hàm thuần, chỉ ở attendance và rewards), `components/`.

Quy tắc đặt tên ở §6.3.

---

## 2. DOMAIN & FUNCTIONAL DESIGN — THIẾT KẾ NGHIỆP VỤ VÀ CHỨC NĂNG

### 2.1 Module Overview

| Module ID | Module name | Business purpose | Responsibilities | Boundaries (không làm) | Dependencies & integrations |
|---|---|---|---|---|---|
| MOD-00 | Identity & Access | BO-01, BO-03 | UC-001, UC-009, UC-023; FR-001 → FR-004, FR-048 (chức vụ, quản lý trực tiếp — SCR-024) | Không phòng ban (sau hạn) | Fado SSO |
| MOD-01 | Devices | BO-03 | UC-002; FR-005 → FR-007, FR-021, FR-024 | Không nhận diện khuôn mặt; không dùng GPS | MOD-00 |
| MOD-02 | Attendance | BO-01, BO-03 | UC-003 → UC-005, UC-008 (lịch, IP), UC-012, UC-013; FR-008 → FR-012, FR-022, FR-023, FR-028, FR-029 | Không QR kiosk (FR-044), không phát hiện bất thường (FR-042); không chấm qua Telegram; **không chấm hộ** (FR-027 bỏ 16/11/2026) | MOD-01, MOD-03, storage |
| MOD-03 | Requests | BO-02 | UC-010, UC-015, UC-016; FR-025, FR-026, FR-033, FR-034 | Không số dư phép (FR-049); một cấp duyệt (quản lý trực tiếp, BR-034) | MOD-00, MOD-02 |
| MOD-04 | Rewards | BO-04, BO-05, BO-06 | UC-005 (thành tích), UC-006, UC-007, UC-008 (quy tắc, lời chúc); FR-013 → FR-020 | Không màn hình cấu hình điểm (FR-043); không hạn dùng điểm (FR-050); không bảng xếp hạng (Q-13) | MOD-02 |
| MOD-05 | Timesheet | BO-02 | UC-017; FR-035 → FR-037 | Không nối phần mềm lương; không nhập dữ liệu máy cũ (Q-23) | MOD-02, MOD-03 |
| MOD-06 | Notifications | BO-05 | UC-014; FR-030 → FR-032, FR-038 | Không chấm công; không gửi selfie, lý do nghỉ, IP (BR-028); không nhắc nhở theo giờ (FR-046) | Telegram Bot API |
| MOD-07 | Solace Redemption | BO-05, BO-06 | UC-018; FR-039 → FR-041 | Không trả thêm tiền; không tích hợp POS | MOD-04 |

### 2.2 Actors & Use Cases

| Actor (BRD 2.1.1) | System role | Use cases | Data access scope (§3.4) |
|---|---|---|---|
| Nhân viên | `EMPLOYEE` (mọi người dùng đều có) | UC-001 → UC-004, UC-007, UC-010, UC-012 (báo lỗi), UC-014 → UC-018 | Owner |
| HR | `HR` | UC-002 (duyệt thiết bị), UC-012, UC-013, UC-017 (bảng công), UC-018 (báo cáo), UC-023 (onboarding, danh mục tổ chức) — **không duyệt đơn** | Global, trừ thao tác cho chính mình (BR-001) |
| BOD | `BOD` | UC-017 (xem bảng công), UC-018 (xem báo cáo) — không chấm công | Global chỉ xem bảng công (không selfie) |
| Admin hệ thống | `ADMIN` | UC-001 (vai trò), UC-008, UC-009, UC-018 (báo cáo, ngân sách) | Global cho cấu hình, nhật ký; dữ liệu công chỉ của mình |
| Quản lý Solace | `SOLACE_MANAGER` (trước 16/11: `SOLACE_STAFF`) | UC-018 (danh mục món, còn/hết, xác nhận phiếu, báo cáo) | Danh mục; phiếu đổi quà (tên, món) |
| Quản lý trực tiếp | `MANAGER` — **suy ra**, không lưu (có ≥ 1 người `manager_id` = mình; ADR-015) | UC-010, UC-015, UC-016, UC-023 (duyệt đơn) | Team — đơn của người nhận mình là quản lý (BR-034) |
| Hệ thống | — | UC-005, UC-006 | — |

```mermaid
flowchart LR
  NV(["Nhân viên"]) --- UC3(["UC-003 Chấm vào"]) & UC4(["UC-004 Chấm ra"]) & UC7(["UC-007 Ví & thành tích"]) & UC10(["UC-010/015/016 Đơn"]) & UC18(["UC-018 Đổi quà"])
  HR(["HR"]) --- UC2(["UC-002 Duyệt thiết bị"]) & UC12(["UC-012 Sự cố"]) & UC17(["UC-017 Bảng công"])
  AD(["Admin"]) --- UC8(["UC-008 Cấu hình"]) & UC9(["UC-009 Nhật ký"])
  QS(["Quầy Solace"]) --- UC18
  SYSX(["Hệ thống"]) --- UC5(["UC-005 Tính công & thành tích"]) & UC6(["UC-006 Chốt tháng"])
```

### 2.3 Functional Specifications

> Từ 16/11/2026 (ADR-017): `requireRole(X)` trong các thẻ dưới được thay bằng `requirePermission("…")` tương ứng ở bảng quyền §3.2 — cùng nhóm người, kiểm ở một chỗ.

Chung cho mọi thao tác ghi: (1) `requireUser()` / `requireRole()` theo §3.3; (2) validate bằng zod; (3) thao tác cho người khác gọi `assertNotSelf()` (BR-001); (4) transaction theo §4.8; (5) ghi `audit_logs` trong cùng transaction với thao tác duyệt, sửa công, sửa điểm, đổi cấu hình, đổi vai trò, lần thử bị chặn bởi BR-001; (6) thông báo Telegram **sau commit** (MOD-06).

**MOD-00 Identity & Access**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-001 · UC-001 · P0 | SCR-001 → API-001 | Fado SSO BFF; callback upsert `users` theo `sso_subject`; lần đầu tạo hồ sơ (vai trò `EMPLOYEE` ngầm định) [Giả định A-44]; `attendance_exempt = true` → ẩn nút chấm | Phiên httpOnly; chuyển SCR-002 | AC-001, AC-002 |
| FR-002 · UC-001 · P0 | SCR-018 → API-002, API-003 | `requirePermission("user_roles.manage")`; API-003 thay `user_roles` (HR, BOD, ADMIN, SOLACE_MANAGER) của người khác (chặn tự đổi, BR-001); ghi audit. `employee_code`, `attendance_exempt` chuyển sang FR-048 (HR, API-058 — thay API-004) | Danh sách người dùng + vai trò | AC-003, AC-004 |
| FR-003 · UC-001 · P0 | Manifest, `app/manifest.ts`, icon | `display: standalone`, `start_url: /`; không service worker cache trang chấm (T-11); trang offline báo cần Internet | Cài lên màn hình chính | AC-005, AC-006 |
| FR-004 · UC-009 · P0 | SCR-020 → API-005 | Mọi module ghi `audit_logs` trong transaction; bảng chặn UPDATE/DELETE bằng trigger (ADR-014); API-005 chỉ đọc, lọc người/loại/ngày | Bảng nhật ký | AC-007, AC-008 |

**MOD-01 Devices**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-005 · UC-002 · P0 | SCR-004 → API-006, API-007 | API-006: tạo `webauthn_challenges` (REGISTER, 60 s, BR-004), trả options (`userVerification: required`, `residentKey: preferred`, `authenticatorAttachment: platform` — Passkey nằm trên chính máy đăng ký, không đăng ký hộ qua QR, `attestation: none`; `excludeCredentials` = Passkey đang dùng / chờ duyệt). API-007: transaction — tiêu challenge (cập nhật có điều kiện), verify, huỷ thiết bị `PENDING` cũ của người đó (UC-002 E4), tạo `devices` `PENDING`; lưu cờ backup (đồng bộ) của credential | Thiết bị "Chờ duyệt"; HR thấy ở SCR-011 | AC-009, AC-010 |
| FR-006 · UC-002 · P0 | SCR-011 → API-008 → API-011 | `requireRole(HR)`, `assertNotSelf(device.user_id)`; API-009 transaction: `PENDING → ACTIVE` có điều kiện, các thiết bị `ACTIVE` khác của người đó → `REVOKED` (BR-002); API-010 từ chối có lý do; API-011 thu hồi | Trạng thái thiết bị đổi; audit | AC-011, AC-012, AC-013 |
| FR-007 · UC-002 · P0 | SCR-011 → API-012, API-013 | `requireRole(HR)`, `assertNotSelf`; `device_exceptions` `valid_to ≤ valid_from + 14 ngày` [Giả định A-43]; lúc chấm: có ngoại lệ hiệu lực → bỏ bước ký, `source = DEVICE_EXCEPTION` (BR-018) | Ngoại lệ có hạn, gắn nhãn | AC-014, AC-015 |
| FR-021 · UC-002 · P0 (Phase 2) | SCR-004 → API-007; API-016 | Client tạo khóa ECDSA P-256 `extractable: false` bằng WebCrypto, lưu IndexedDB, gửi khoá công khai (JWK) kèm đăng ký; mỗi lần chấm ký **cùng challenge** bằng khóa này; server verify cả hai chữ ký (BR-019) | Máy khác có Passkey đồng bộ bị từ chối | AC-073, AC-074, AC-075 |
| FR-024 · UC-002 · P0 (Phase 2) | SCR-005 → API-014 | `policy_versions` mới nhất có `effective_from ≤ hôm nay`; chưa có `policy_acceptances` → mọi API chấm trả `POLICY_NOT_ACCEPTED` (BR-021); API-014 ghi chấp nhận | Nút Chấm chỉ hiện sau đồng ý | AC-081, AC-082 |

**MOD-02 Attendance**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-008 · UC-003 · P0 | SCR-002 → API-015 (`startCheck` IN) → API-016 (`submitCheck`) | API-015: kiểm IP (FR-010), thiết bị `ACTIVE` hoặc ngoại lệ (BR-003, BR-018), nội quy (BR-021, từ Phase 2), chưa có IN hôm nay (BR-006) → tạo challenge 60 s. API-016: (Phase 2) upload selfie **trước** transaction; transaction §4.8 "Chấm vào": khoá `users` FOR UPDATE, tiêu challenge, verify Passkey (+ khóa thiết bị), kiểm lại IP, chèn `attendance_events` IN (`UNIQUE` một IN/ngày), gọi FR-014; commit; sau commit gửi Telegram (FR-031) | Biên nhận "Chấm vào hh:mm" + lời chúc + hộp + chuỗi (SCR-003) ≤ 3 s (NFR-001) | AC-016, AC-017, AC-018, AC-019 |
| FR-009 · UC-004 · P0 | SCR-002 → API-015 (OUT) → API-016 | Như FR-008 cho OUT; cần IN hôm nay (`NOT_CHECKED_IN`); cho nhiều OUT, lấy lần cuối (BR-006, A-41); trong cùng transaction: tính ngày (engine FR-011), cập nhật hộp treo (FR-014), dư công bằng giao dịch điều chỉnh (FR-015), mốc chuỗi (FR-016) | Lời tạm biệt + giờ làm + điểm | AC-020, AC-021, AC-022 |
| FR-010 · UC-003/004/008 · P0 | `lib/client-ip`; SCR-019 → API-018, API-019; API-020 | IP = phần tử thứ `TRUSTED_PROXY_HOPS` từ phải của `X-Forwarded-For` do Traefik gắn (ADR-010); hợp lệ khi thuộc một `office_networks` ALLOW và không thuộc BLOCK (`inet <<= cidr`), IPv4/IPv6 (BR-005); API-020 trả IP mà server thấy (chẩn đoán T-02) | `NOT_OFFICE_NETWORK` hoặc tiếp tục | AC-023, AC-024, AC-025, AC-026 |
| FR-011 · UC-005 · P0 | `features/attendance/engine/computeDay()`; gọi từ API-016, API-033, API-026, API-041, API-042 | Hàm thuần: vào (IN còn hiệu lực), ra (OUT cuối), đơn đã duyệt, sự cố, `calendar_days` → phút làm thực (BR-007), trạng thái + công 0/0,5/1 + ký hiệu (BR-008, A-37), cờ "ra sau 20:00"; ngày theo `Asia/Ho_Chi_Minh` (BR-031). **Không lưu kết quả** (ADR-007) | Trạng thái ngày cho SCR-002, SCR-007, SCR-015 | AC-027 → AC-035 |
| FR-012 · UC-008 · P0 | SCR-019 → API-021, API-022 | `calendar_days(date PK, kind)`: HOLIDAY, COMPENSATORY_OFF, MAKEUP_WORKDAY; ngày làm việc = (T2–T6 và không HOLIDAY/COMPENSATORY_OFF) hoặc MAKEUP_WORKDAY (BR-009); seed lễ 2026–2027 | Ngày lễ/làm bù áp dụng ngay khi tính lại | AC-036, AC-037, AC-038 |
| FR-022 · UC-003 · P0 (Phase 2) | SCR-002 (camera trước, `<input capture="user">`) → API-016 | Client nén ~200 KB (canvas, JPEG); server kiểm loại/kích thước, `PutObject` key ngẫu nhiên **trước** transaction; transaction chèn `selfies` gắn IN; không cho quyền camera → IN có `selfie_missing = true`, không hộp (A-45); OUT không cần ảnh | "Đã lưu ảnh" trên biên nhận | AC-076, AC-077, AC-078 |
| FR-023 · UC-013 · P0 (Phase 2) | SCR-016 → API-023; cron API-024 | API-023: `requireRole(HR)`, presigned GET 5 phút; API-024 (cron): xoá object và đặt `deleted_at` cho `selfies` có `expires_at < now()` (60 ngày, BR-020) | Ảnh hoặc "Ảnh đã hết hạn lưu" | AC-079, AC-080 |
| ~~FR-027 · UC-011~~ — **Bỏ 16/11/2026** | — (SCR-013, API-025, PER-007 gỡ; migration `remove_proxy_check` bỏ `source = PROXY` và `users.no_suitable_device`) | Không ai chấm thay người khác. Quên / hỏng máy → đơn bù công FR-025 (API-029, API-033), tính như BR-022 | — | ~~AC-090 → AC-093~~ → AC-130 |
| FR-028 · UC-012 · P0 (Phase 2) | SCR-014 → API-026 | `requireRole(HR)`; transaction: tạo `incidents` + `incident_users` (khi phạm vi danh sách), chèn sự kiện `source = INCIDENT` cho người được chọn theo giờ mặc định 08:30 / 17:30 hoặc HR nhập; không tính hạn mức bù công, giữ chuỗi, giữ hộp treo (BR-024, A-53) | Ngày ký hiệu SC | AC-094, AC-095 |
| FR-029 · UC-012 · P0 (Phase 2) | SCR-009 → API-027; SCR-014 → API-028 | Lưu `error_reports` (mô tả, giờ, user agent, mã lỗi cuối do client giữ); HR xem, đánh dấu đã xử lý | Báo lỗi tới HR | AC-096 |

**MOD-03 Requests**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-025 · UC-010 · P0 (Phase 2) | SCR-008 → API-029 | Ngày cần bù là ngày làm việc trong 3 ngày làm việc gần nhất (BR-022, A-46); giờ đề nghị trong 07:30–20:00 giờ VN; tạo `correction_requests` `PENDING` | Đơn "Chờ duyệt" | AC-083, AC-084, AC-085 |
| FR-026 · UC-010/015/016 · P0 (Phase 2) | SCR-012 `/team/requests` → API-033; SCR-008 → API-032 | API-033: `requireRole(MANAGER)`, `assertNotSelf`; transaction khoá `users` của người tạo đơn rồi kiểm `users.manager_id = actor` (BR-034, sai → `FORBIDDEN`); `PENDING → APPROVED/REJECTED` có điều kiện (từ chối phải có `review_note`, BR-027); bù công được duyệt → chèn sự kiện `source = CORRECTION`, vô hiệu sự kiện sai (`voided_at`) nếu thay thế; tính lại mốc chuỗi (FR-016). API-032: người tạo hủy khi `PENDING` | Trạng thái đơn; công, chuỗi tính lại | AC-086 → AC-089 |
| FR-033 · UC-015 · P0 (Phase 3) | SCR-008 → API-030 | `leave_requests(from_date, to_date, part FULL/AM/PM, leave_type)`; nửa ngày chỉ một ngày; không trùng ngày với đơn nghỉ/công tác `PENDING`/`APPROVED` khác (BR-025, kiểm trong transaction có khoá `users`) | Đơn "Chờ duyệt"; khi duyệt: P / P½ | AC-105, AC-106, AC-107 |
| FR-034 · UC-016 · P0 (Phase 3) | SCR-008 → API-031 | `business_trip_requests(from_date, to_date, destination, purpose)`; kiểm trùng như FR-033; khi duyệt: mỗi ngày làm việc trong khoảng = CT 1 công, giữ chuỗi, không điểm (BR-026) | Đơn "Chờ duyệt" | AC-108 |

**MOD-04 Rewards**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-013 · UC-003/004/008 · P0 | API-016 (output); SCR-019 → API-038, API-039 | Chọn ngẫu nhiên một câu `greetings` đang bật theo `kind` MORNING/GOODBYE; thay biến `{ten}`, `{chuoi}`, `{diem}`, `{gio_lam}`; kho trống → câu mặc định trong code | Lời chúc trên SCR-003 | AC-039, AC-040, AC-041 |
| FR-014 · UC-003 · P0 | Trong transaction API-016 (IN) và API-016 (OUT) | IN: điều kiện quay (ngày làm việc, IN đầu tiên, ≤ 09:00, không thiếu selfie, không nửa phép, ngân sách chưa tạm dừng) (BR-010); số ngẫu nhiên `crypto.randomInt` ở server theo bảng xác suất của `reward_rule_sets` hiệu lực; Jackpot: khoá advisory theo tháng, đếm công ty ≤ 5, người ≤ 1; áp trần tháng 150 (cắt phần vượt); chèn `reward_boxes` `PENDING`. OUT: đủ công → `CREDITED` + giao dịch `BOX`; thiếu → `CANCELLED` (OUT sau đủ công → `CREDITED` lại) (BR-011) | Hiệu ứng mở hộp; "Treo" → "Đã cộng"/"Đã hủy" | AC-042 → AC-047 |
| FR-015 · UC-004 · P0 | Trong transaction API-016 (OUT) | Phút dư = phút làm thực − 480 → bậc thang (BR-012); chỉ ngày làm việc, nguồn PASSKEY/DEVICE_EXCEPTION (không bù công, sự cố); mục tiêu ngày = min(bậc, 12, trần tháng còn lại); chèn giao dịch `OVERTIME` bằng **chênh lệch** với tổng đã ghi cho ngày đó | "⏱ +n điểm" | AC-048 → AC-053 |
| FR-016 · UC-005/007 · P0 | `engine/streak.ts`; gọi sau API-016 (OUT), API-033, API-026; hiển thị API-017, API-036 | Duyệt ngược từ hôm nay theo ngày làm việc: +1 Đúng giờ; giữ: T7, CN, lễ, phép/công tác/sự cố; bù công (kể cả quên / hỏng máy) giữ tối đa 2 lần/tháng; đứt: đi muộn, thiếu công, vắng, đơn từ chối (BR-013). Mốc: tập mức đã trả của chuỗi hiện tại = các giao dịch `STREAK` có `work_date` trong chuỗi; chỉ trả mức chưa có (BR-014) | 🔥 n ngày, lịch T2–T6 2 tuần, mốc tiếp theo | AC-054 → AC-060 |
| FR-017 · UC-005/007 · P0 | `engine/tier.ts`; API-017, API-036 | Ngày phải đi làm, tỉ lệ, hạng (BR-015) tính khi đọc từ ngày bắt đầu dùng app; ngưỡng tháng 11/2026 ≥ 8 ngày (A-34) | Hạng tạm tính + còn thiếu | AC-061, AC-062 |
| FR-018 · UC-006 · P0 | `ensureMonthClosed()` gọi đầu mọi request đã đăng nhập (rẻ: đọc `month_closings`) | Tháng trước chưa có `month_closings` → transaction có khoá advisory: chèn `month_closings` (`ON CONFLICT DO NOTHING`, 0 dòng → dừng), tính hạng từng người, chèn `monthly_tiers` (snapshot) + giao dịch `TIER` (BR-015, A-51) | Hạng chốt; chúc mừng Telegram (FR-032) | AC-063 → AC-066 |
| FR-019 · UC-007 · P0 | SCR-006 → API-036; SCR-016 → API-040 | Số dư = tổng `point_transactions` (khi đọc, ADR-007); khả dụng = số dư − tổng phiếu `HELD` còn hạn; lịch sử phân trang; API-040 (HR) điều chỉnh tay: lý do bắt buộc, `assertNotSelf`, giao dịch `ADJUSTMENT` (BR-017) | Số dư, lịch sử, sắp hết hạn (sau hạn) | AC-067, AC-068 |
| FR-051 · UC-007 · P0 (17/11/2026) | SCR-026 `/rewards/honors` → API-065, API-066 | Mọi người đã đăng nhập xem (`requireUser`, gồm BOD); chỉ tên + đơn vị của người đạt Kim cương, không số liệu cá nhân (BR-037). Tháng này: `previewTier` cho cả công ty bằng `computeDaysForUsers` (tính khi đọc, ADR-007 — cùng cách SCR-006); tháng đã chốt gần nhất: `monthly_tiers`. Thứ tự theo tên gọi (`Intl.Collator('vi')`), không thứ hạng. `users.honor_hidden` chỉ chính người đó đổi (id lấy từ phiên). Logic thuần ở `features/rewards/engine/honors.ts` |
| FR-020 · UC-008 · P0 | `scripts/seed-reward-rules.ts` + API-037 (không có UI trong hạn) | `reward_rule_sets(config jsonb, effective_from)` (ADR-009); zod kiểm cấu trúc + `HARD_LIMITS` trong code: một lần ≤ 20, Jackpot ≤ 50, kỳ vọng/ngày ≤ 8, hộp/tháng ≤ 200, dư công ≤ 15/ngày ≤ 200/tháng, mốc ≤ 500, chu kỳ ≤ 1.000, hạng ≤ 300; `effective_from > hôm nay`. Mọi lần ghi điểm dương áp trần tổng 1.500/người/tháng (BR-016) | SCR-019 hiện phiên bản đang hiệu lực (chỉ đọc) | AC-069 → AC-072 |

**MOD-05 Timesheet**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-035 · UC-017 · P0 (Phase 3) | SCR-007 → API-041 | `computeDay()` cho từng ngày của tháng, chỉ người đang đăng nhập (Owner) | Lịch tháng có ký hiệu, giờ vào/ra | AC-109 |
| BR-036 · kỳ công | SCR-007, SCR-015, API-041 → API-043 | `periodBounds("YYYY-MM")` = 28 tháng trước → 27 (engine/timesheet.ts); mặc định kỳ chứa hôm nay (`periodOf`). Khoá: `isLocked(ngày, hôm nay)` khi ngày ≤ `lockedThrough(hôm nay)` → `submitRequest` / `cancelRequest` / `reviewRequest` / `createIncident` báo `PERIOD_LOCKED`; danh sách đơn hiện "Quá hạn chốt công". Phần thưởng (hạng, trần điểm, ngân sách) giữ tháng dương lịch | Bảng công / Excel / lịch theo kỳ | AC-133 |
| FR-036 · UC-017 · P0 (Phase 3) | SCR-015 → API-042 | `requirePermission("timesheet.view")` (HR, BOD); mọi người không `attendance_exempt` × ngày của **kỳ 28 → 27**; lọc tên, công ty, phòng ban; ô mở SCR-016 chỉ khi có `timesheet.detail` (HR — selfie, BR-020); tổng công, phép, đi muộn, phút thiếu, phút dư, bù công | Bảng công kỳ | AC-110, AC-111 |
| FR-037 · UC-017 · P0 (Phase 3) | SCR-015 → API-043 | `can("timesheet.view")`; exceljs 2 sheet theo mẫu Phụ lục A.13, kỳ 28 → 27, thêm cột Công ty, Phòng ban, Vị trí, Email; lọc theo `?q=&company=&department=` như màn hình; cột tổng là công thức `SUMIFS` trên cột số của "Chi tiết" (`dayTotals` — cùng quy tắc `summarizeMonth`) | File `bang-cong-ky-YYYY-MM.xlsx` | AC-112 |

**MOD-06 Notifications (mở rộng)**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-030 · UC-014 · P1 | SCR-009 → API-044, API-046; bot → API-045 | API-044 tạo `telegram_link_codes` (16 byte ngẫu nhiên, 10 phút) và link `t.me/<bot>?start=<code>`; API-045 kiểm header `X-Telegram-Bot-Api-Secret-Token`; `/start <code>`: tiêu mã (cập nhật có điều kiện `used_at IS NULL AND expires_at > now()`), upsert `telegram_links`; `/stop` hoặc API-046 xoá liên kết (BR-028) | "Đã kết nối" / "Mã hết hạn" | AC-097, AC-098, AC-099 |
| FR-031 · UC-014 · P1 | Sau commit API-016, API-026; nút → API-045 | Gửi `sendMessage` chờ tối đa 3 s, lỗi chỉ ghi log (ADR-005); nội dung tối thiểu; nút "Không phải tôi" mang `callback_data = eventId.HMAC`; API-045 kiểm HMAC và `chat_id` thuộc chủ sự kiện → đặt `not_me_reported_at`, tạo `error_reports` cho HR | Tin biên nhận ≤ 1 phút (A-50) | AC-100 → AC-103 |
| FR-032 · UC-014 · P1 | Sau commit khi có giao dịch `STREAK`, Jackpot, `TIER` | Như FR-031, mẫu tin chúc mừng | Tin chúc mừng | AC-104 |
| FR-038 · UC-014 · P1 (Phase 3+) | Sau commit API-007, API-029 → API-031, API-049 | Gửi cho mọi người có vai trò HR (thiết bị, đơn) hoặc `SOLACE_STAFF` (phiếu) đã liên kết; nút URL mở đúng màn hình, **không** có nút duyệt | Tin báo việc | AC-113 |

**MOD-07 Solace Redemption (mở rộng, Phase 4)**

| FR · UC · P | Entry point | Processing logic (server) | Output | Expected behavior |
|---|---|---|---|---|
| FR-039 · UC-018 · P1 | SCR-021 `/solace/catalog` (Quản lý Solace) → API-047; SCR-022 → API-048; SCR-010 (đọc) | `solace_items(name, price_vnd, is_addon, availability)`; giá điểm = ⌈giá ÷ hệ số ÷ 10⌉ × 10 với hệ số 100 đ/điểm từ quy tắc hiệu lực, **tính khi đọc** (BR-029); món phụ thu và Tạm hết không có nút đổi | Danh mục có giá điểm | AC-114 |
| FR-040 · UC-018 · P1 | SCR-010 → API-049; SCR-022 → API-050 | API-049 transaction: khoá `users`, kiểm khả dụng ≥ giá, ≤ 2 phiếu `HELD`/`DELIVERED` hôm nay, món còn hàng; tạo `redemptions` `HELD` (snapshot giá đ và giá điểm, `qr_token` ngẫu nhiên, 15 phút). API-050 (`SOLACE_STAFF`): `HELD → DELIVERED` có điều kiện `expires_at > now()` + chèn giao dịch `REDEMPTION` âm cùng transaction; phiếu quá hạn đọc là `EXPIRED` và được đánh dấu khi gặp (BR-029) | Phiếu QR đếm ngược; "Đã giao" | AC-115 → AC-119 |
| FR-041 · UC-018 · P1 | SCR-017 → API-052; SCR-019 → API-053 | Tổng hợp theo tháng: điểm phát theo `source`, điểm đã đổi, quy tiền (× 100 đ), món đổi nhiều; so `monthly_budgets`: ≥ 80% → cảnh báo; ≥ 100% → `on_exceed` WARN hoặc PAUSE_BOX (FR-014 không quay) (BR-030) | Báo cáo + cảnh báo | AC-120 |
| FR-048 · UC-023 · P0 (16/11/2026) | SCR-024 `/hr/employees` → API-057, API-058; SCR-025 `/hr/organization` → API-059 → API-064; SCR-012 `/team/requests` (manager) | `requirePermission("employee.manage")`; API-058 khoá `users` của nhân viên, `assertNotSelf`; phòng ban phải thuộc công ty (kiểm + FK ghép `(department_id, company_id)` + CHECK); manager ≠ chính người đó, không vòng (trigger); "Hoàn tất onboarding" (hoặc đã onboarding) bắt buộc đủ công ty, phòng ban, vị trí, manager (BOD được trống) rồi đặt `onboarded_at`, `onboarded_by_id` (BR-035), audit `user.onboard`; lưu nháp cho phép thiếu. Chọn phòng ban → gợi ý trưởng phòng làm manager (client). Danh mục: tên không trùng (không phân biệt hoa thường, phòng ban trong cùng công ty), xoá khi không còn người / phòng ban | Danh sách Chờ onboarding / Chưa đăng ký thiết bị / Tất cả; form trong ngăn phải; manager thấy Đơn chờ duyệt | AC-127, AC-131, AC-132, AC-134 |

### 2.4 Business Workflow

**UC-002 Đăng ký & duyệt thiết bị**

```mermaid
sequenceDiagram
  actor NV as Nhân viên
  participant UI as SCR-004
  participant A as API-006/007
  actor HR as HR
  participant H as API-009
  participant DB as PostgreSQL
  NV->>UI: Đăng ký thiết bị này
  UI->>A: startDeviceRegistration
  A->>DB: tạo challenge REGISTER (60 s)
  A-->>UI: options WebAuthn
  UI->>NV: vân tay/FaceID → tạo Passkey (+ khóa thiết bị, Phase 2)
  UI->>A: finishDeviceRegistration(attestation, deviceKeyJwk)
  A->>DB: tx: tiêu challenge, verify, hủy PENDING cũ, tạo devices PENDING
  A-->>UI: Chờ HR duyệt
  HR->>H: approveDevice(id)
  H->>DB: tx: assertNotSelf; PENDING→ACTIVE; ACTIVE cũ→REVOKED; audit
```

| Flow | BRD ref | System handling |
|---|---|---|
| Main | UC-002 bước 1–6 | Như sơ đồ |
| Alternative | A1 / A2 / A3 | API-010 (lý do bắt buộc) / API-011 / API-012 |
| Exception | E1 máy không hỗ trợ | Client phát hiện `PublicKeyCredential` không có → hướng dẫn liên hệ HR; không gọi API-007 |
| Exception | E2 hủy vân tay | Client bắt `NotAllowedError` → "Bạn đã hủy đăng ký"; challenge hết hạn tự nhiên |
| Exception | E3 HR tự duyệt | `SELF_ACTION_FORBIDDEN`; rollback; audit ghi lần thử (ngoài transaction chính) |
| Exception | E4 đã có PENDING | API-007 chuyển thiết bị `PENDING` cũ → `REJECTED` (lý do "Thay bằng thiết bị mới") trong cùng transaction |

**UC-003 Chấm công vào**

```mermaid
sequenceDiagram
  actor NV as Nhân viên
  participant UI as SCR-002
  participant S as API-015 startCheck
  participant C as API-016 submitCheck
  participant S3 as Storage
  participant DB as PostgreSQL
  participant TG as Telegram
  NV->>UI: Chấm vào
  UI->>S: kind=IN
  S->>DB: kiểm IP, thiết bị, nội quy, chưa có IN → tạo challenge
  S-->>UI: challenge
  UI->>NV: (Phase 2) chụp selfie · vân tay/FaceID → ký challenge (+ khóa thiết bị)
  UI->>C: FormData(assertion, deviceSig, selfie, idempotencyKey)
  C->>S3: PutObject selfie (trước transaction)
  C->>DB: tx: khoá users, tiêu challenge, verify, kiểm IP lại, chèn IN, quay hộp → reward_boxes PENDING
  C-->>UI: biên nhận + lời chúc + hộp + chuỗi
  C--)TG: sau commit: biên nhận (FR-031)
```

| Flow | BRD ref | System handling |
|---|---|---|
| Main | UC-003 bước 1–8 | Như sơ đồ |
| Alternative | A1 sau 09:00 | Không chèn `reward_boxes`; vẫn lời chúc |
| Alternative | A2 ngoại lệ thiết bị | Bỏ verify chữ ký; `source = DEVICE_EXCEPTION` |
| Alternative | A3 ngày không làm việc | Chèn IN, không hộp; phản hồi "Hôm nay không phải ngày làm việc" |
| Alternative | A4 từ chối camera | `selfie_missing = true`, không hộp |
| Exception | E1 IP | `NOT_OFFICE_NETWORK` ở API-015 (và API-016 kiểm lại); không ghi |
| Exception | E2 thiết bị | `DEVICE_PENDING` / `DEVICE_REVOKED`; không ghi |
| Exception | E3 chữ ký | `PASSKEY_VERIFY_FAILED` / `CHALLENGE_EXPIRED`; rollback |
| Exception | E4 đã chấm | `ALREADY_CHECKED_IN` (vi phạm unique cũng trả mã này) |
| Exception | E5 mất mạng | `idempotencyKey` UNIQUE: gửi lại trả kết quả cũ; object selfie mồ côi được cron dọn |
| Exception | E6 Telegram lỗi | Ngoài transaction; chỉ log |

**UC-004 Chấm công ra**

| Flow | BRD ref | System handling |
|---|---|---|
| Main | UC-004 bước 1–5 | API-015 (OUT) → API-016: tx khoá `users`, chèn OUT, `computeDay()`, cập nhật hộp (FR-014), giao dịch dư công chênh lệch (FR-015), mốc chuỗi (FR-016); trả lời tạm biệt |
| Alternative | A1 ra lần 2 | Chèn OUT mới; tính lại; giao dịch `OVERTIME` bằng chênh lệch; hộp `CANCELLED → CREDITED` nếu nay đủ công |
| Alternative | A2 sau 20:00 | Ghi giờ thật; engine tính tới 20:00, cờ `after_20h` hiện ở SCR-016 |
| Alternative | A3 thiếu công | Hộp `CANCELLED`; phản hồi số phút thiếu |
| Exception | E1 chưa IN | `NOT_CHECKED_IN`; không ghi |
| Exception | E2, E3 | Như UC-003 E1, E3; OUT cũ giữ nguyên |

**UC-005 / UC-006 (Hệ thống)**

| Flow | BRD ref | System handling |
|---|---|---|
| UC-005 main | bước 1–5 | Không có tiến trình nền: tính khi đọc (`computeDay`, `streak`, `tier`); ghi điểm chỉ ở các thao tác ghi đã khoá `users` |
| UC-005 E1 | dữ liệu mâu thuẫn | Engine trả trạng thái `NEEDS_REVIEW` ("Cần HR kiểm tra"); không ghi điểm cho ngày đó |
| UC-005 E2 | vượt trần | Cắt phần vượt; `reason = "Chạm trần …"` trên giao dịch |
| UC-006 main | bước 1–5 | `ensureMonthClosed()` (FR-018) |
| UC-006 E1 | hai yêu cầu cùng lúc | `pg_advisory_xact_lock` + `month_closings` PK |
| UC-006 E2 | đơn duyệt sau chốt | Không chốt lại (A-51); HR điều chỉnh bằng API-040 |

**UC-010 / UC-015 / UC-016 Đơn và duyệt (chung)**

```mermaid
sequenceDiagram
  actor NV as Nhân viên
  participant F as SCR-008
  participant A as API-029/030/031
  actor HR as HR
  participant R as API-033 reviewRequest
  participant DB as PostgreSQL
  NV->>F: Tạo đơn
  F->>A: submit (idempotencyKey)
  A->>DB: tx: khoá users; kiểm BR-022/025/026; chèn đơn PENDING
  A--)HR: sau commit: Telegram báo việc (FR-038)
  HR->>R: approve / reject(note)
  R->>DB: tx: assertNotSelf; PENDING→APPROVED/REJECTED có điều kiện; (bù công) chèn sự kiện CORRECTION; tính lại mốc chuỗi; audit
```

| Flow | BRD ref | System handling |
|---|---|---|
| Exception | UC-010 quá hạn / giờ ngoài khung | `REQUEST_DEADLINE_PASSED` / `TIME_OUT_OF_RANGE`; không tạo |
| Exception | UC-015, UC-016 trùng ngày | `REQUEST_OVERLAP`; không tạo |
| Exception | Từ chối thiếu lý do | `REASON_REQUIRED` |
| Exception | Tự duyệt | `SELF_ACTION_FORBIDDEN` |
| Exception | Duyệt đơn đã xử lý / đã hủy | Cập nhật có điều kiện 0 dòng → `INVALID_STATE` |

UC-012, UC-013, UC-014, UC-018: luồng một bước ghi, đặc tả ở thẻ FR §2.3 và §4.8; ngoại lệ → mã lỗi §5.6 (`REASON_REQUIRED`, `SELF_ACTION_FORBIDDEN`, `LINK_CODE_EXPIRED`, `INSUFFICIENT_POINTS`, `DAILY_REDEMPTION_LIMIT`, `VOUCHER_EXPIRED`, `VOUCHER_USED`).

### 2.5 State Management

| Entity | States (giá trị lưu — nhãn BRD) | Initial / final |
|---|---|---|
| `devices` | `PENDING` Chờ duyệt · `ACTIVE` Đang dùng · `REJECTED` Từ chối · `REVOKED` Đã thu hồi | PENDING / REJECTED, REVOKED |
| `reward_boxes` (điểm treo) | `PENDING` Treo · `CREDITED` Đã cộng · `CANCELLED` Đã hủy | PENDING / CREDITED |
| `correction_requests`, `leave_requests`, `business_trip_requests` | `PENDING` Chờ duyệt · `APPROVED` Đã duyệt · `REJECTED` Từ chối · `CANCELLED` Đã hủy | PENDING / APPROVED, REJECTED, CANCELLED |
| `redemptions` (phiếu đổi quà) | `HELD` Đang giữ · `DELIVERED` Đã giao · `EXPIRED` Hết hạn | HELD / DELIVERED, EXPIRED |
| Tháng (`month_closings`) | không có dòng = Đang mở · có dòng = Đã chốt | Đang mở / Đã chốt |
| Ngày công (tính khi đọc, không lưu) | Chưa có dữ liệu · Đang làm · Đã tính · Thiếu chấm ra; phân loại: Đúng giờ, Đi muộn, Thiếu công, Nửa ngày, Vắng, Nghỉ phép, Công tác, Lễ, Cần HR kiểm tra | — |

```mermaid
stateDiagram-v2
  [*] --> PENDING: FR-005
  PENDING --> ACTIVE: FR-006 (BR-001, BR-002)
  PENDING --> REJECTED: FR-006 (lý do) / thiết bị mới
  ACTIVE --> REVOKED: FR-006 thu hồi / duyệt thiết bị mới
```

```mermaid
stateDiagram-v2
  [*] --> PENDING: FR-025/033/034
  PENDING --> APPROVED: FR-026 (BR-001)
  PENDING --> REJECTED: FR-026 (BR-027 lý do)
  PENDING --> CANCELLED: FR-026 người tạo hủy
```

| From → To | Trigger (actor, action) | Guard condition | Side effects |
|---|---|---|---|
| devices PENDING → ACTIVE | HR, API-009 | BR-001; `status = 'PENDING'` | Thiết bị ACTIVE khác → REVOKED; audit; Telegram cho nhân viên |
| devices ACTIVE → REVOKED | HR, API-011 / API-009 | BR-001 | Audit |
| reward_boxes PENDING → CREDITED | Hệ thống, API-016 OUT | Ngày đủ công (BR-011) | Giao dịch `BOX` (áp trần) |
| reward_boxes PENDING / CANCELLED → CANCELLED / CREDITED | Hệ thống, API-016 OUT | Thiếu / đủ công tại lần OUT mới nhất | Có / không giao dịch `BOX` |
| Đơn PENDING → APPROVED | HR, API-033 | BR-001; `status = 'PENDING'` | Sự kiện CORRECTION (bù công); tính lại mốc chuỗi; audit; Telegram |
| Đơn PENDING → REJECTED | HR, API-033 | `review_note` không rỗng (BR-027) | Audit; Telegram |
| Đơn PENDING → CANCELLED | Người tạo, API-032 | `user_id = actor` | — |
| redemptions HELD → DELIVERED | Quầy, API-050 | `status = 'HELD' AND expires_at > now()` | Giao dịch `REDEMPTION` âm |
| redemptions HELD → EXPIRED | Hệ thống khi đọc / API-050 | `expires_at ≤ now()` | Điểm giữ trở lại khả dụng |
| Tháng Đang mở → Đã chốt | Hệ thống, FR-018 | Tháng đã qua; chưa có `month_closings` | `monthly_tiers`, giao dịch `TIER` |

### 2.6 Domain Model

| Entity / Value object | Type | Key attributes | Relationships | Module |
|---|---|---|---|---|
| User | Entity | sso_subject, email, employee_code, không chấm công | 1–n UserRole, Device, AttendanceEvent, PointTransaction | MOD-00 |
| Device | Entity (aggregate root) | credential, khóa thiết bị, trạng thái | n–1 User | MOD-01 |
| DeviceException | Entity | khoảng hiệu lực ≤ 14 ngày | n–1 User | MOD-01 |
| PolicyVersion, PolicyAcceptance | Entity | phiên bản, ngày hiệu lực; thời điểm đồng ý | n–n User | MOD-01 |
| AttendanceEvent | Entity | IN/OUT, thời điểm, nguồn, IP, cờ | n–1 User, 0..1 Selfie | MOD-02 |
| WorkDayResult | Value object (tính khi đọc) | phút làm thực, trạng thái, công, ký hiệu | từ events + requests + calendar | MOD-02 |
| CorrectionRequest, LeaveRequest, BusinessTripRequest | Entity (aggregate root) | khoảng ngày / giờ đề nghị, trạng thái, người duyệt | n–1 User | MOD-03 |
| Incident | Entity | khoảng giờ, phạm vi | n–n User | MOD-02 |
| RewardBox | Entity | hộp, điểm rút, trạng thái | 1–1 (user, ngày) | MOD-04 |
| PointTransaction | Entity (sổ cái) | số điểm ±, nguồn, ngày công | n–1 User | MOD-04 |
| RewardRuleSet | Entity | cấu hình + ngày hiệu lực | — | MOD-04 |
| Streak, Tier | Value object (tính khi đọc) | số ngày, mốc; hạng, tỉ lệ | — | MOD-04 |
| MonthlyTier | Entity (snapshot) | hạng đã chốt | n–1 User | MOD-04 |
| SolaceItem, Redemption | Entity | giá đ; phiếu giữ điểm | n–1 User, n–1 SolaceItem | MOD-07 |
| TelegramLink | Entity | chat_id | 1–1 User | MOD-06 |

**Domain events** (thực thi sau commit bằng gọi trực tiếp MOD-06, không có message bus): `AttendanceRecorded` → biên nhận (FR-031); `StreakMilestoneReached`, `JackpotWon`, `MonthClosed` → chúc mừng (FR-032); `DeviceRegistered`, `RequestSubmitted`, `RedemptionCreated` → báo việc (FR-038); `RequestReviewed`, `DeviceReviewed` → báo người tạo (BRD 2.3.4).

### 2.7 Business Invariants

| Rule | Type | Enforced at | Error / response |
|---|---|---|---|
| BR-001 Không tự duyệt | Business rule | `assertNotSelf()` trong mọi action §3.3 có "(trừ của mình)"; trong transaction | `SELF_ACTION_FORBIDDEN` — "Không được tự duyệt cho chính mình"; ghi audit lần thử. Người duyệt thay: [Chưa xác nhận — Q-22] |
| BR-002 Một thiết bị đang dùng | Data integrity | Unique một phần `devices(user_id) WHERE status='ACTIVE'` (§4.7); API-009 thu hồi cái cũ trong cùng transaction | `CONFLICT` nếu tranh chấp |
| BR-003 Thiết bị đã duyệt | Business rule | API-015, API-016: thiết bị của credential phải `ACTIVE` và thuộc người đang đăng nhập | `DEVICE_PENDING` / `DEVICE_REVOKED` / `DEVICE_NOT_REGISTERED` |
| BR-004 Challenge một lần | Business rule | `UPDATE webauthn_challenges SET used_at=now() WHERE id=$1 AND used_at IS NULL AND expires_at>now()` (60 s, A-40) | `CHALLENGE_EXPIRED` / `PASSKEY_VERIFY_FAILED` |
| BR-005 IP văn phòng | Business rule | `lib/client-ip` + `office_networks` (ALLOW, không BLOCK) ở API-015 và lặp lại ở API-016 | `NOT_OFFICE_NETWORK` — "Bạn chưa kết nối Wi-Fi Fado (đang dùng 4G hoặc VPN?)" |
| BR-006 Một IN, một OUT mỗi ngày (sửa 18/11) | Data integrity | Unique một phần `attendance_events_one_in_per_day` / `_one_out_per_day` (`WHERE voided_at IS NULL`); gỡ lần chấm nhầm = `voided_at` qua API-067 (`features/attendance/void-event.ts`, gỡ IN thì gỡ luôn OUT cùng ngày) | `ALREADY_CHECKED_IN`, `ALREADY_CHECKED_OUT` |
| BR-007 Khung tính công (v3 từ 19/11/2026) | Business rule | `workMinutesBetween(in, out, rules, "workStart")` — tính từ giờ vào theo quy định; khung chấm `checkOpen`–`checkClose` (05:00–23:59) chặn ở `checkWindowError` ("Ngoài thời gian làm việc"); ngày trước 19/11 tính từ `checkOpen` (`isV3`) | `OUTSIDE_CHECK_WINDOW` |
| BR-008 Phân loại ngày (v3 từ 19/11/2026) | Business rule | `engine/compute-day.ts` `sessionsOf()` — buổi sáng / chiều mỗi buổi 0,5, `late` / `lateMinutes` / `early` / `earlyMinutes` chỉ đánh dấu; trạng thái mới `EARLY_LEAVE` (M); `legacyTail()` giữ 480 / 240 phút + hạn vào muộn cho ngày trước 19/11 | — |
| BR-038 Làm ngày nghỉ (18/11) | Business rule | `computeDay({ offday })`: `OFFDAY_SHIFT` (LC, công theo buổi) / `OFFDAY_OT` (TC, `offdayMinutes`); `offdayError()` (engine/requests.ts); unique một phần `offday_work_requests_one_active_per_day` | `REQUEST_OVERLAP`, `VALIDATION_ERROR` |
| BR-009 Ngày làm việc | Business rule | `engine/workday.ts` đọc `calendar_days` | Phản hồi "Hôm nay không phải ngày làm việc" |
| BR-010 Hộp điểm | Business rule | FR-014 trong transaction API-016 (khoá `users`; khoá advisory Jackpot theo tháng) | — (cắt trần, thông báo "Đã chạm trần điểm hộp tháng này") |
| BR-011 Điểm treo | Business rule | FR-014 khi OUT; `reward_boxes` unique `(user_id, work_date)` | — |
| BR-012 Dư công | Business rule | FR-015 trong transaction OUT | — |
| BR-013 Chuỗi | Business rule | `engine/streak.ts` (hàm thuần) | — |
| BR-014 Điểm chuỗi | Business rule | `rewards/streak.ts` `payMilestones` trong transaction có khoá `users`; tập mức đã trả của chuỗi hiện tại. Quy tắc v2 (17/11): mỗi mức từ `streakStartDays` (3) có `streakDailyPoints` (10) + thưởng mốc; mỗi ngày tính theo phiên bản quy tắc hiệu lực ngày đó (`ruleTimeline` — ADR-009, không áp dụng ngược) | — |
| BR-015 Hạng tháng | Business rule | `engine/tier.ts`; chốt ở FR-018 (khoá advisory + PK `month_closings`). Ngưỡng, cờ `tierNoAbsence` đọc từ phiên bản quy tắc hiệu lực **ngày cuối tháng** — tạm tính (SCR-006, SCR-026, SCR-028) dùng cùng bản với lúc chốt; ngày ·SC không tính vào ngày phải đi làm | — |
| BR-016 Giới hạn cứng | Business rule | `HARD_LIMITS` + zod ở API-037; `applyCaps()` mọi giao dịch dương | `RULES_LIMIT_EXCEEDED` — "Vượt giới hạn cứng: …" |
| BR-017 Sổ cái | Data integrity | `point_transactions` không có action UPDATE/DELETE; trigger chặn (ADR-014); `CHECK (amount <> 0)`; điều chỉnh tay có `reason` NOT NULL khi `source='ADJUSTMENT'` | `FORBIDDEN` |
| BR-018 Ngoại lệ thiết bị | Business rule | `CHECK (valid_to > valid_from AND valid_to <= valid_from + interval '14 days')`; API-015 kiểm hiệu lực | `DEVICE_EXCEPTION_EXPIRED` |
| BR-019 Khóa thiết bị | Business rule | API-016 verify chữ ký ECDSA với `devices.device_public_key` (từ Phase 2, cờ cấu hình `REQUIRE_DEVICE_KEY`) | `DEVICE_KEY_INVALID` — "Thiết bị chưa được đăng ký" |
| BR-020 Selfie | Business rule | API-016 (IN đầu ngày); `selfies.expires_at = created_at + 60 ngày`; cron API-024 | `VALIDATION_ERROR` (ảnh quá lớn/sai loại) |
| BR-021 Đồng ý nội quy | Business rule | `requirePolicyAccepted()` ở API-015, API-016, API-006 | `POLICY_NOT_ACCEPTED` |
| BR-022 Bù công | Business rule | API-029: hạn 3 ngày làm việc (engine workday), giờ 07:30–20:00; hạn mức giữ chuỗi trong `engine/streak.ts` | `REQUEST_DEADLINE_PASSED` / `TIME_OUT_OF_RANGE` |
| ~~BR-023 Chấm hộ~~ — **Bỏ 16/11/2026** | Business rule | Không có API chấm thay; enum `event_source` không còn PROXY | — |
| BR-024 Sự cố | Business rule | API-026: `CHECK (ends_at > starts_at)`; sự kiện `source='INCIDENT'` | `VALIDATION_ERROR` |
| BR-025 Nghỉ phép | Business rule | `CHECK (part = 'FULL' OR from_date = to_date)`, `CHECK (from_date <= to_date)`; `EXCLUDE` trùng trong `leave_requests`; trùng chéo với công tác kiểm trong transaction khoá `users` | `REQUEST_OVERLAP` |
| BR-026 Công tác | Business rule | Như BR-025 cho `business_trip_requests` | `REQUEST_OVERLAP` |
| BR-027 Trạng thái đơn | Constraint | Cập nhật có điều kiện `status='PENDING'`; `CHECK (status <> 'REJECTED' OR review_note IS NOT NULL)` | `INVALID_STATE` / `REASON_REQUIRED` |
| BR-028 Telegram | Business rule | MOD-06: chỉ gửi khi có `telegram_links`; mẫu tin cố định; timeout 3 s; mã liên kết một lần 10 phút | `LINK_CODE_EXPIRED` |
| BR-029 Đổi quà | Business rule | API-049 trong transaction khoá `users`; API-050 cập nhật có điều kiện; `CHECK (price_vnd > 0)` | `INSUFFICIENT_POINTS` / `DAILY_REDEMPTION_LIMIT` / `ITEM_UNAVAILABLE` / `VOUCHER_EXPIRED` / `VOUCHER_USED` |
| BR-030 Ngân sách | Business rule | API-052 tính; FR-014 đọc trạng thái tạm dừng | — (cảnh báo trên SCR-017) |
| BR-034 Người duyệt đơn | Business rule / Data integrity | API-033 kiểm `users.manager_id = actor` trong transaction sau `lockUser`; `CHECK (manager_id <> id)`; trigger `users_manager_no_cycle` (đệ quy ≤ 100 cấp) | `FORBIDDEN`; lỗi ô `managerId` ở API-058 |
| BR-035 Onboarding trước thiết bị | Business rule | `startDeviceRegistration` / `finishDeviceRegistration` / `approveDevice` / `grantDeviceException` kiểm `users.onboarded_at`; CHECK `onboarded_by_id ⇒ onboarded_at`, `department_id ⇒ company_id` | `NOT_ONBOARDED` |
| BR-036 Chốt công ngày 27 | Business rule | `assertPeriodOpen()` trong `features/requests/requests.ts`, kiểm ngày trong `createIncident` | `PERIOD_LOCKED` |
| ADR-016 Miễn chấm công (sửa 18/11) | Data integrity | `users.attendance_exempt` do HR đặt ở SCR-024 (API-058); trigger `user_roles_sync_bod` đã bỏ (migration `attendance_rules_v3`); `award()` bỏ qua, `adjustPoints` chặn cộng điểm người miễn chấm | `ATTENDANCE_EXEMPT` |
| BR-031 Giờ Việt Nam | Validation rule | `timestamptz` UTC; `work_date` theo `Asia/Ho_Chi_Minh` (§4.3); `@date-fns/tz` | — |
| BR-032 Phạm vi dữ liệu | Constraint | `scopeWhere(user)` mọi query; `requireRole()` mọi action | `FORBIDDEN` (403) / `NOT_FOUND` |
| Không sửa sự kiện chấm | Constraint | Không có action UPDATE `attendance_events` ngoài `voided_at` qua API-033 | — |

### 2.8 Module Integration

| Integration | Type | Data exchanged | Direction · frequency | Failure handling |
|---|---|---|---|---|
| Mọi module → MOD-00 | Internal | user, roles | Đồng bộ, mỗi request | — |
| MOD-02 → MOD-04 | Internal (gọi hàm trong cùng transaction) | kết quả ngày | Mỗi OUT, duyệt đơn, sự cố | Rollback cùng transaction |
| MOD-02/03/04/07 → MOD-06 | Internal (sau commit) | sự kiện miền §2.6 | Mỗi sự kiện | Lỗi chỉ log |
| Fado SSO | External (OIDC) | danh tính, email | Mỗi lần đăng nhập | E1 UC-001 |
| Storage nội bộ | External (S3 API) | ảnh selfie | 1 lần/người/ngày; xoá hằng ngày | Upload lỗi → `INTERNAL_ERROR`, không ghi lần chấm, cho thử lại; object mồ côi cron dọn [Giả định] |
| Telegram Bot API | External (HTTPS + webhook) | tin nhắn tối thiểu; `/start`, `/stop`, callback | Ra: mỗi sự kiện; vào: khi người dùng thao tác | Timeout 3 s, không thử lại (ADR-005); bị chặn → chỉ thông báo trong app (R-07) |
| Máy chấm công cũ | — | — | Không tích hợp (Q-23) | — |

---

## 3. SECURITY & AUTHORIZATION DESIGN — THIẾT KẾ BẢO MẬT VÀ PHÂN QUYỀN

### 3.1 Authentication

- **Authentication method (ADR-018, sửa 18/11/2026):** hai cách, bật / tắt bằng biến môi trường — **Phase demo:** email + mật khẩu (`AUTH_PASSWORD_LOGIN=1`; mật khẩu băm scrypt `lib/password.ts`, BR-039 sai 5 lần khoá 15 phút); nút Fado SSO hiện nhưng báo "mở ở bản chính thức" (`AUTH_SSO_LOGIN=0`). **Phase chính thức:** Fado SSO — OIDC Authorization Code + PKCE, BFF (FDVC-D05), `AUTH_PASSWORD_LOGIN=0`; tài khoản tạo sẵn cùng email được gắn `sso_subject` ở lần đầu. Passkey (WebAuthn) gắn thiết bị **không** để đăng nhập mà để **ký mỗi lần chấm** (RP ID `attendance.fadoai.com`, `userVerification: required`).
- **Session / token management (ADR-018):** **access token JWT HS256** (`SESSION_SECRET`) sống **12 giờ**, **không có refresh token** — hết hạn đăng nhập lại. Claim: `sub` (user id), `ver` (= `users.token_version`), `amr` (`pwd` | `sso`), `iss` / `aud` = `fado-attendance`, `typ` = `access`. Trình duyệt / PWA: cookie `session` httpOnly, Secure (production), SameSite=Lax, `maxAge` 12 giờ (API-068). Ứng dụng khác: `POST /api/auth/token` (API-070) → `{ access_token, token_type: "Bearer", expires_in: 43200 }`, gửi `Authorization: Bearer`. Mỗi request `getCurrentUser()` xác thực token rồi đọc lại người dùng: tài khoản bị khoá (`disabled_at`) hoặc `ver` ≠ `token_version` → coi như chưa đăng nhập. Đổi / đặt lại mật khẩu, khoá tài khoản → `token_version + 1` (thu hồi mọi token cũ). Quyền **không** nằm trong token (đọc lại mỗi request — đổi vai trò có hiệu lực ngay). `proxy.ts` chỉ kiểm lạc quan có cookie hoặc header Bearer.
- **Account lifecycle:** HR / Admin tạo tài khoản (API-073, `user.create`); Admin khoá / mở, đặt lại mật khẩu (API-074, API-075, `user.manage`); nhân viên tự đổi mật khẩu (API-071). Phase chính thức: hồ sơ tạo ở lần đăng nhập SSO đầu (A-44) nếu chưa có; bootstrap vai trò từ `ADMIN_EMAILS` / `HR_EMAILS` / `SOLACE_EMAILS`. Onboarding tự phục vụ: Phase sau.

### 3.2 Authorization Model

- **Model (ADR-019, 18/11/2026):** RBAC **user → role → permission lưu trong database** (`roles`, `permissions`, `role_permissions`, `user_roles`) + điều kiện ABAC: chủ sở hữu bản ghi (Owner), **không phải chính mình** (BR-001), trạng thái bản ghi. Danh mục quyền cố định trong code (`lib/permissions.ts` — kiểu `Permission`), migration nạp vào bảng `permissions`; Admin chọn quyền cho vai trò (SCR-030, API-076) và tạo vai trò mới. `getCurrentUser()` cộng dồn quyền của mọi vai trò mỗi request → `requirePermission()` / `can()`; menu khu quản lý hiện theo cùng danh sách. Khu quản lý mở cho ai có ít nhất một quyền (`requireBackOffice()`).

| Role (code) | Actor (BRD) | Description |
|---|---|---|
| `EMPLOYEE` | Nhân viên | Vai trò ngầm định (`roles.implicit`) cho mọi người dùng — không gán tay (trigger `user_roles_no_implicit`); thao tác dữ liệu của mình |
| `MANAGER` | Quản lý trực tiếp | Ngầm định — **suy ra** trong `getCurrentUser()`: là `manager_id` ở ít nhất một `employee_assignments` của người khác (ADR-015, ADR-020); quyền `request.review` |
| `HR` | HR | Tạo tài khoản, onboarding / phân công, miễn chấm công, danh mục tổ chức; thiết bị; sự cố; giờ làm việc; lịch nghỉ lễ, nội quy, lời chúc; bảng công (cả chi tiết, selfie); gỡ lần chấm nhầm; điều chỉnh điểm; **cấu hình điểm (hộp quà random), ngân sách**; báo cáo quà. Không duyệt đơn |
| `BOD` | BOD | Xem bảng công (không chi tiết ngày / selfie), báo cáo chi phí quà. Gán vai trò BOD → trigger `user_roles_bod_exempt` bật `attendance_exempt` (ADR-016 sửa lần 2) |
| `ADMIN` | Admin hệ thống | **Chỉ** Wi-Fi / IP văn phòng, tài khoản (tạo, khoá, đặt lại mật khẩu), gán vai trò, vai trò & quyền, nhật ký (PO 18/11/2026) |
| `SOLACE_STAFF` | Nhân viên Solace | Phục vụ nước: danh mục món, Còn / Tạm hết, xác nhận phiếu đổi quà (đổi lại tên từ `SOLACE_MANAGER` — migration `auth_rbac_org_assignments`) |
| *(tự tạo)* | — | Admin tạo ở SCR-030 (mã `^[A-Z][A-Z0-9_]{1,39}$`), chọn quyền từ danh mục; xoá được khi không còn ai giữ |

**Vai trò ≠ vị trí ≠ quản lý trực tiếp.** Vai trò là nhóm quyền; vị trí (`positions`) chỉ là chức danh; quản lý trực tiếp đi theo phân công (`employee_assignments.manager_id`). Bộ quyền mặc định của vai trò hệ thống (migration nạp, `DEFAULT_ROLE_PERMISSIONS` trong `lib/permissions.ts` — `tests/rbac.db.test.ts` đối chiếu):

| Quyền (`permissions.code`) | Vai trò mặc định | PER |
|---|---|---|
| `request.review` | MANAGER (ngầm định) | PER-006 |
| `employee.manage` | HR | PER-022 |
| `user.create` | HR, ADMIN | PER-025 |
| `device.review` | HR | PER-003, PER-004 |
| `incident.manage` | HR | PER-008, PER-020 |
| `schedule.manage` | HR | PER-011 |
| `attendance_settings.manage` | HR | PER-029 |
| `attendance.void` | HR | PER-023 |
| `timesheet.view` | HR, BOD | PER-011 |
| `timesheet.detail` | HR | PER-009, PER-012 |
| `rewards_report.view` | HR, BOD | PER-019 |
| `points.adjust` | HR | PER-013 |
| `reward_rules.manage` | HR | PER-024 |
| `solace.catalog`, `solace.counter` | SOLACE_STAFF | PER-017, PER-018 |
| `network.manage` | ADMIN | PER-028 |
| `user.manage` | ADMIN | PER-026 |
| `user_roles.manage` | ADMIN | PER-014 |
| `roles.manage` | ADMIN (luôn giữ cùng `user_roles.manage` — API-076 chặn bỏ) | PER-027 |
| `audit.view` | ADMIN | PER-016 |

### 3.3 Permission Matrix

| ID | Resource | Action | Nhân viên | HR | Admin | Nhân viên Solace |
|---|---|---|---|---|---|---|
| PER-001 | `attendance_events` | Chấm vào/ra | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) |
| PER-002 | `devices` | Đăng ký | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) |
| PER-003 | `devices` | Duyệt / từ chối / thu hồi | ❌ | ✅ (trừ của mình) | ❌ | ❌ |
| PER-004 | `device_exceptions` | Bật / thu hồi | ❌ | ✅ (trừ của mình) | ❌ | ❌ |
| PER-005 | Đơn (3 bảng) | Tạo / hủy | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) |
| PER-006 | Đơn (5 bảng) | Duyệt / từ chối | Chỉ `MANAGER` — Team: đơn của người có một phân công `manager_id` = mình, trừ đơn của mình (BR-034, BR-001) | ❌ | ❌ | ❌ |
| PER-007 | ~~`attendance_events` (PROXY)~~ | ~~Chấm hộ~~ — **Bỏ 16/11/2026** | ❌ | ❌ | ❌ | ❌ |
| PER-008 | `incidents` | Khai báo | ❌ | ✅ | ❌ | ❌ |
| PER-009 | `selfies` | Xem | ❌ | ✅ | ❌ | ❌ |
| PER-010 | Lịch công cá nhân | Xem | ✅ (Owner) | ✅ | ✅ (Owner) | ✅ (Owner) |
| PER-011 | Bảng công (kỳ 28 → 27); `work_schedules` | Xem, xuất Excel; giờ làm việc | ❌ (BOD ✅ xem bảng công) | ✅ | ❌ | ❌ |
| PER-012 | `point_transactions` | Xem ví | ✅ (Owner) | ✅ (Global) | ✅ (Owner) | ✅ (Owner) |
| PER-013 | `point_transactions` | Điều chỉnh tay | ❌ | ✅ (trừ của mình, lý do) | ❌ | ❌ |
| PER-014 | `user_roles` | Gán vai trò (không gồm vai trò ngầm định) | ❌ | ❌ | ✅ (trừ vai trò của mình) | ❌ |
| PER-015 | ~~Cấu hình chung~~ — **tách 18/11/2026** thành PER-024 (điểm, ngân sách — HR), PER-028 (Wi-Fi — Admin), PER-029 (lịch, nội quy, lời chúc — HR) | — | — | — | — | — |
| PER-016 | `audit_logs` | Xem | ❌ | ❌ | ✅ | ❌ |
| PER-017 | `solace_items` | Quản lý món / còn-hết | ❌ | ❌ | ❌ | ✅ |
| PER-018 | `redemptions` | Tạo (Owner) / xác nhận | ✅ tạo (Owner) | ✅ tạo (Owner) | ✅ tạo (Owner) | ✅ tạo (Owner), ✅ xác nhận |
| PER-019 | Báo cáo chi phí quà | Xem | ❌ (BOD ✅) | ✅ | ❌ | ❌ |
| PER-020 | `error_reports` | Gửi (Owner) / xem | ✅ gửi | ✅ gửi, xem | ✅ gửi | ✅ gửi |
| PER-021 | `telegram_links` | Kết nối / hủy | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) | ✅ (Owner) |
| PER-022 | `users` (mã NV, miễn chấm công, onboarding), `employee_assignments`, `companies`, `departments`, `positions`, `work_locations` | Xem / sửa | ❌ | ✅ (trừ dòng của mình — BR-001) | ❌ | ❌ |
| PER-023 | `attendance_events.voided_at` | Gỡ lần chấm nhầm (API-067; `attendance.void`) | ❌ | ✅ (trừ của mình — BR-001) | ❌ (bỏ 18/11) | ❌ |
| PER-024 | `reward_rule_sets`, `monthly_budgets` | Cấu hình điểm (hộp quà random), ngân sách (`reward_rules.manage`) | ❌ | ✅ | ❌ | ❌ |
| PER-025 | `users` | Tạo tài khoản (`user.create`, API-073) | ❌ | ✅ | ✅ | ❌ |
| PER-026 | `users.disabled_at`, `password_hash`, `token_version` | Khoá / mở, đặt lại mật khẩu (`user.manage`, API-074, API-075) | ❌ | ❌ | ✅ (trừ của mình) | ❌ |
| PER-027 | `roles`, `role_permissions` | Vai trò & quyền (`roles.manage`, API-076, API-077) | ❌ | ❌ | ✅ | ❌ |
| PER-028 | `office_networks` | Wi-Fi / IP văn phòng (`network.manage`) | ❌ | ❌ | ✅ | ❌ |
| PER-029 | `calendar_days`, `policy_versions`, `greetings` | Lịch nghỉ lễ, nội quy, lời chúc (`attendance_settings.manage`) | ❌ | ✅ | ❌ | ❌ |

Người giữ cả `HR` và `ADMIN` vẫn bị `assertNotSelf()` chặn khi thao tác cho chính mình. Bảng trên là bộ quyền **mặc định** (18/11/2026); Admin đổi được ở SCR-030 (ADR-019) — server luôn kiểm theo `role_permissions` hiện tại.

### 3.4 Data Access Scope

| Scope | Meaning | Roles | Implementation |
|---|---|---|---|
| Global | Toàn bộ dữ liệu công | HR (dữ liệu công), ADMIN (cấu hình, nhật ký) | Không lọc; vẫn qua `assertNotSelf` |
| Organization | Không áp dụng — một tổ chức | — | — |
| Team | Đơn của nhân viên nhận mình là quản lý trực tiếp ở **một phân công bất kỳ** (BR-034, ADR-020) | MANAGER | `where: { user: { assignments: { some: { managerId: me } } } }` (`features/requests/requests.ts`); duyệt kiểm lại trong transaction sau `lockUser` |
| Department | Không áp dụng trong hạn — phòng ban sau hạn | — | — |
| User / Owner | Dữ liệu của chính mình | EMPLOYEE; ADMIN với dữ liệu công; SOLACE_STAFF với dữ liệu công | `where: { userId: me }` |

Mọi truy vấn danh sách và chi tiết đi qua `scopeWhere(user, resource)`; truy cập ngoài phạm vi trả `NOT_FOUND` cho chi tiết, `FORBIDDEN` cho chức năng không có quyền (AC-004, AC-068, AC-079, AC-111).

### 3.5 Security Policies

| Policy | Design |
|---|---|
| Access restrictions | Least privilege; mọi trang và action gọi `requireUser()` / `requireRole()`; `assertNotSelf()` cho §3.3 "(trừ của mình)"; route cron và webhook kiểm secret riêng; giới hạn tần suất API-015/016 (10 lần/phút/người) [Giả định] |
| Chống chấm từ xa (PROPOSAL §1.8) | Passkey + khóa thiết bị (L-03); IP văn phòng chỉ lấy từ proxy tin cậy (ADR-010, AC-025); danh sách BLOCK cho IP đi ra của VPN (REQ-37, L-01); L-02 chấp nhận rủi ro tới khi IT chặn (Q-21, R-05) |
| Data protection | Dữ liệu cá nhân: selfie (chỉ HR, presigned 5 phút, xoá 60 ngày), IP, liên kết Telegram; dữ liệu sinh trắc **không** tới server; HTTPS; không ghi IP đầy đủ, ảnh, token vào log; tin Telegram tối thiểu (BR-028); Nghị định 13/2023/NĐ-CP, Luật Bảo vệ dữ liệu cá nhân 2025 (C-04); điều khoản đồng ý FR-024 |
| Audit logging | `audit_logs` (chỉ thêm, trigger chặn sửa/xoá — ADR-014): duyệt/từ chối/thu hồi thiết bị, ngoại lệ, duyệt đơn, sự cố, điều chỉnh điểm, đổi vai trò, đổi cấu hình, lần thử bị BR-001 chặn |
| Secrets management | Chỉ trong biến môi trường; `.env.example` chỉ có tên biến; callback Telegram ký HMAC |

---

## 4. DATABASE DESIGN — THIẾT KẾ CƠ SỞ DỮ LIỆU

### 4.1 Database Architecture

PostgreSQL, schema `public`; Prisma quản lý schema và migration; extension `btree_gist` (EXCLUDE); không lưu file binary trong database (chỉ object key); thời điểm `timestamptz` (UTC); ngày công `date` theo `Asia/Ho_Chi_Minh`. 29 bảng — gần ngưỡng tách 30 (§9.2).

### 4.2 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : granted
  roles ||--o{ role_permissions : has
  permissions ||--o{ role_permissions : in
  companies ||--o{ companies : parent_child
  companies ||--o{ departments : has
  departments ||--o{ departments : parent_child
  users ||--o{ employee_assignments : has
  companies ||--o{ employee_assignments : employs
  departments ||--o{ employee_assignments : belongs
  positions ||--o{ employee_assignments : holds
  work_locations ||--o{ employee_assignments : at
  users ||--o{ employee_assignments : manages
  users ||--o{ devices : registers
  users ||--o{ device_exceptions : granted
  users ||--o{ policy_acceptances : accepts
  policy_versions ||--o{ policy_acceptances : accepted
  users ||--o{ attendance_events : records
  devices ||--o{ attendance_events : signs
  attendance_events ||--o| selfies : has
  users ||--o{ correction_requests : submits
  users ||--o{ leave_requests : submits
  users ||--o{ business_trip_requests : submits
  correction_requests ||--o{ attendance_events : creates
  incidents ||--o{ incident_users : affects
  incidents ||--o{ attendance_events : creates
  users ||--o{ reward_boxes : opens
  users ||--o{ point_transactions : owns
  users ||--o{ monthly_tiers : earns
  month_closings ||--o{ monthly_tiers : closes
  solace_items ||--o{ redemptions : redeemed
  users ||--o{ redemptions : holds
  users ||--o| telegram_links : links
  users ||--o{ telegram_link_codes : requests
  users ||--o{ error_reports : reports
  users ||--o{ webauthn_challenges : asks
  users ||--o{ audit_logs : acts
```

### 4.3 Database Schema

Mọi bảng có `id uuid PK` (trừ khi ghi khác), `created_at`, `updated_at timestamptz NOT NULL`. Chỉ liệt kê cột nghiệp vụ.

**MOD-00**

| Table | Columns (kiểu · ràng buộc) | FR |
|---|---|---|
| `users` | `sso_subject text UNIQUE NOT NULL` · `email citext UNIQUE NOT NULL` · `full_name text NOT NULL` · `employee_code text UNIQUE NULL` (Q-25) · `attendance_exempt bool NOT NULL default false` · `first_seen_on date NOT NULL` (ngày bắt đầu dùng app, BR-015) · `position_id uuid NULL FK positions RESTRICT` · `manager_id uuid NULL FK users RESTRICT` + `CHECK (manager_id <> id)` + trigger `users_manager_no_cycle` (BR-034) | FR-001, FR-002, FR-048 |
| `positions` | `name text UNIQUE NOT NULL` (`CHECK` không rỗng, không thừa khoảng trắng, ≤ 100) · `sort_order int` · seed BOD, Quản lý, Trưởng nhóm, Nhân viên, Thực tập sinh (migration `employees_positions_managers`) | FR-048 |
| `companies` | `name text UNIQUE NOT NULL` (CHECK không rỗng, ≤ 100) · seed "Fado" (migration `companies_departments_onboarding`) | FR-048 |
| `departments` | `company_id FK NOT NULL` · `name` · `head_id FK users NULL` (trưởng phòng) · UNIQUE `(company_id, name)` · UNIQUE `(id, company_id)` (đích FK ghép) | FR-048 |
| `users` (thêm 16/11) | `company_id FK` · `department_id` + FK ghép `(department_id, company_id) → departments(id, company_id)` · CHECK `department_id ⇒ company_id` · `onboarded_at timestamptz NULL`, `onboarded_by_id FK` (CHECK người bấm ⇒ thời điểm) — BR-035; `attendance_exempt` chỉ trigger ghi theo vai trò BOD (ADR-016) | FR-048, FR-002 |
| `users` (thêm 17/11) | `honor_hidden bool NOT NULL default false` — tự ẩn tên khỏi Vinh danh tháng (FR-051, BR-037); migration `honor_hidden` | | |
| `users` (sửa 18/11) | `attendance_exempt` — HR đặt (SCR-024, ADR-016 sửa); bỏ trigger `user_roles_sync_bod` | | |
| `users` (M15, 18/11 — migration `auth_rbac_org_assignments`) | `sso_subject` **NULL được** (tài khoản tạo sẵn; gắn ở lần SSO đầu) · `password_hash text NULL` (CHECK `LIKE 'scrypt$%'`) · `token_version int NOT NULL default 0` · `disabled_at timestamptz NULL` · `failed_login_count int NOT NULL default 0` · `locked_until timestamptz NULL` · `last_login_at` · CHECK bộ đếm ≥ 0. **Bỏ** `company_id`, `department_id`, `position_id`, `manager_id` (chuyển sang `employee_assignments`, dữ liệu cũ thành phân công chính) + trigger `users_manager_no_cycle` | FR-054, FR-055 |
| `companies` (M15) | `parent_id FK companies NULL` (công ty mẹ) · CHECK ≠ chính mình · trigger `companies_no_cycle` (`tree_no_cycle`) | FR-057 |
| `departments` (M15) | `parent_id NULL` + FK ghép `(parent_id, company_id) → departments(id, company_id)` (bộ phận cùng công ty với phòng ban cha) · CHECK ≠ chính mình · trigger `departments_no_cycle` | FR-057 |
| `work_locations` (M15) | `name text UNIQUE NOT NULL` (CHECK ≤ 150) · `address text NULL` | FR-057 |
| `employee_assignments` (M15 — EMPLOYEE_ASSIGNMENTS) | `user_id FK NOT NULL` · `company_id FK NOT NULL` · `department_id NULL` + FK ghép `(department_id, company_id) → departments(id, company_id)` · `position_id FK NULL` · `manager_id FK users NULL` · `work_location_id FK NULL` · `employment_type employment_type (FULL_TIME, PART_TIME, PROBATION, INTERN, CONTRACTOR)` · `start_date date NULL` · `is_primary bool` · unique một phần `(user_id) WHERE is_primary` · unique biểu thức `(user_id, company_id, coalesce(department_id), coalesce(position_id))` · CHECK `manager_id <> user_id` · trigger `employee_assignments_manager_no_cycle` (đệ quy qua mọi phân công) | FR-057, FR-048, FR-026 |
| `roles` (M15) | `code text UNIQUE NOT NULL` (CHECK `^[A-Z][A-Z0-9_]{1,39}$`) · `name` (CHECK ≤ 60) · `description` · `is_system bool` · `implicit bool` (CHECK `implicit ⇒ is_system`) · seed EMPLOYEE, MANAGER (implicit), HR, BOD, ADMIN, SOLACE_STAFF | FR-056 |
| `permissions` (M15) | `code text PK` · `name` · `group_name` · `description` · `sort_order` — danh mục = `lib/permissions.ts` | FR-056 |
| `role_permissions` (M15) | PK `(role_id, permission_code)` · FK CASCADE hai phía · seed bộ quyền mặc định | FR-056 |
| `user_roles` (M15) | PK `(user_id, role_id)` (thay cột enum `role` — dữ liệu cũ chuyển theo mã, `SOLACE_MANAGER` → `SOLACE_STAFF`) · `granted_by_id FK users NULL` · trigger `user_roles_no_implicit` (chặn gán vai trò ngầm định), `user_roles_bod_exempt` (gán BOD → `attendance_exempt = true`) · bỏ enum `role` | FR-002, FR-056 |
| `reward_rule_sets` (M15) | Thêm phiên bản v3 hiệu lực 19/11/2026 = `RULES_V3` (migration `reward_rules_v3_box_band`): hộp +5…+10 / +11…+20 / +21…+40 / +50…+100, trần hộp 300/tháng | FR-020 |
| `offday_work_requests` (18/11, M14-04) | `id` · `user_id FK` · `work_date date` · `mode offday_mode (SHIFT, OVERTIME)` · `reason` · `status request_status` · `reviewed_by_id`, `reviewed_at`, `review_note` · `idempotency_key UNIQUE` | CHECK lý do 1–500, đã duyệt / từ chối có người duyệt, từ chối có lý do, không tự duyệt; `UNIQUE (user_id, work_date) WHERE status IN ('PENDING','APPROVED')` | BR-038, BR-001, BR-027, BR-034 |
| `user_roles` | PK `(user_id FK, role enum Role)`; `Role` = HR, ADMIN, BOD, SOLACE_MANAGER (MANAGER không lưu — suy ra từ `manager_id`, ADR-015); trigger `user_roles_sync_bod` | FR-002 |
| `audit_logs` | `actor_id FK users NULL` · `action text NOT NULL` · `target_type text` · `target_id uuid` · `before jsonb` · `after jsonb` · `reason text` | FR-004 |

**MOD-01**

| Table | Columns | FR |
|---|---|---|
| `devices` | `user_id FK NOT NULL` · `label text` · `status enum DeviceStatus default PENDING` · `credential_id bytea UNIQUE NOT NULL` · `credential_public_key bytea NOT NULL` · `sign_count bigint NOT NULL` · `transports text[]` (danh sách chỉ đọc nguyên khối, xem §4.6) · `backup_eligible bool`, `backup_state bool` · `device_public_key jsonb NULL` (JWK, Phase 2) · `user_agent text` (snapshot lúc đăng ký) · `reviewed_by_id FK users NULL` · `reviewed_at`, `review_note` | FR-005, FR-006, FR-021 |
| `webauthn_challenges` | `user_id FK` · `purpose enum (REGISTER, CHECK_IN, CHECK_OUT)` · `challenge text UNIQUE NOT NULL` · `expires_at timestamptz NOT NULL` · `used_at NULL` | FR-005, FR-008, FR-009 |
| `device_exceptions` | `user_id FK` · `granted_by_id FK users` · `valid_from`, `valid_to timestamptz` · `reason text NOT NULL` · `revoked_at NULL` | FR-007 |
| `work_schedules` (M12-02) | `effective_from date UNIQUE` · `check_open`, `work_start`, `late_limit`, `lunch_start`, `lunch_end`, `work_end`, `check_close` smallint (phút trong ngày, giờ VN) · `note` · `created_by_id FK users NULL` · CHECK thứ tự mốc giờ, `work_end − work_start − nghỉ trưa = 480`. Ngày D dùng dòng có `effective_from` lớn nhất ≤ D (ADR-007: đổi giờ không tính lại ngày cũ). Seed 01/01/2026 (đúng giờ ≤ 09:00) + 14/11/2026 (08:30–17:30, hạn muộn 10:15) | FR-011, FR-008 |
| `work_schedules` (sửa 18/11) | Dòng mới hiệu lực 2026-11-19: `check_open` 300, `check_close` 1439, `late_limit` = `lunch_start` (không còn hạn vào muộn); các dòng sau 19/11 cũng đổi khung. Form SCR-023 không còn ô hạn vào muộn | | BR-007, BR-008 |
| `policy_versions` | `version int UNIQUE NOT NULL` · `content_md text NOT NULL` · `effective_from date NOT NULL` | FR-024 |
| `policy_acceptances` | `user_id FK` · `policy_version_id FK` · `accepted_at` · UNIQUE `(user_id, policy_version_id)` | FR-024 |

**MOD-02**

| Table | Columns | FR |
|---|---|---|
| `office_networks` | `cidr cidr UNIQUE NOT NULL` · `kind enum (ALLOW, BLOCK)` · `label text` | FR-010 |
| `calendar_days` | PK `date date` · `kind enum (HOLIDAY, COMPENSATORY_OFF, MAKEUP_WORKDAY)` · `name text` | FR-012 |
| `attendance_events` | `user_id FK NOT NULL` · `kind enum (IN, OUT)` · `occurred_at timestamptz NOT NULL` · `work_date date` = ngày VN của `occurred_at` (generated column, §4.6) · `source enum (PASSKEY, DEVICE_EXCEPTION, CORRECTION, INCIDENT)` · `device_id FK NULL` · `ip inet NULL` · `selfie_missing bool NOT NULL default false` · `not_me_reported_at NULL` · `created_by_id FK users` · `reason text NULL` · `correction_request_id FK NULL` · `incident_id FK NULL` · `voided_at`, `voided_by_id NULL` · `idempotency_key text UNIQUE NULL` | FR-008, FR-009, FR-025 → FR-028 |
| `selfies` | `attendance_event_id FK UNIQUE NOT NULL` · `object_key text UNIQUE NOT NULL` · `size_bytes int CHECK > 0` · `expires_at timestamptz NOT NULL` · `deleted_at NULL` | FR-022, FR-023 |
| `incidents` | `starts_at`, `ends_at timestamptz NOT NULL` · `scope enum (ALL, LIST)` · `description text NOT NULL` · `created_by_id FK` | FR-028 |
| `incident_users` | PK `(incident_id FK CASCADE, user_id FK)` | FR-028 |
| `error_reports` | `user_id FK` · `message text NOT NULL` · `client_info jsonb` (snapshot thiết bị, không lọc) · `last_error_code text` · `attendance_event_id FK NULL` (khi từ "Không phải tôi") · `handled_at`, `handled_by_id NULL` | FR-029, FR-031 |

**MOD-03**

| Table | Columns | FR |
|---|---|---|
| `correction_requests` | `user_id FK` · `work_date date NOT NULL` · `requested_in_at`, `requested_out_at timestamptz NULL` (ít nhất một) · `reason text NOT NULL` · `status enum RequestStatus default PENDING` · `reviewed_by_id FK NULL`, `reviewed_at`, `review_note` · `idempotency_key UNIQUE NULL` | FR-025, FR-026 |
| `leave_requests` | `user_id FK` · `from_date`, `to_date date NOT NULL` · `part enum (FULL, AM, PM)` · `leave_type enum LeaveType` [Chưa xác nhận — Q-06; tạm: ANNUAL, SICK, UNPAID, OTHER — Giả định A-55] · `reason text NOT NULL` · trạng thái, người duyệt như trên · `idempotency_key UNIQUE NULL` | FR-033, FR-026 |
| `business_trip_requests` | `user_id FK` · `from_date`, `to_date date NOT NULL` · `destination text NOT NULL` · `purpose text NOT NULL` · trạng thái, người duyệt như trên · `idempotency_key UNIQUE NULL` | FR-034, FR-026 |

**MOD-04**

| Table | Columns | FR |
|---|---|---|
| `greetings` | `kind enum (MORNING, GOODBYE)` · `text text NOT NULL` · `active bool default true` | FR-013 |
| `reward_rule_sets` | `version int UNIQUE` · `effective_from date UNIQUE NOT NULL` · `config jsonb NOT NULL` (ADR-009) · `created_by_id FK` · chỉ thêm (trigger) | FR-020 |
| `reward_boxes` | `user_id FK` · `work_date date NOT NULL` · UNIQUE `(user_id, work_date)` · `rule_set_id FK` · `tier enum (COMMON, GOOD, RARE, JACKPOT)` · `points_drawn int CHECK > 0` · `points int CHECK 0..points_drawn` (sau trần hộp tháng — AC-044) · `status enum BoxStatus default PENDING` | FR-014 |
| `point_transactions` | `user_id FK NOT NULL` · `amount int NOT NULL CHECK <> 0` · `source enum (BOX, OVERTIME, STREAK, TIER, ADJUSTMENT, REDEMPTION)` · `work_date date NULL` (ngày công liên quan) · `streak_level int NULL` (mốc, chỉ khi STREAK) · `reward_box_id FK UNIQUE NULL` · `redemption_id FK UNIQUE NULL` · `period_month date NULL` (khi TIER) · `reason text NULL` · `created_by_id FK NULL` | FR-014 → FR-019, FR-040 |
| `month_closings` | PK `month date` (ngày 1) · `closed_at` | FR-018 |
| `monthly_tiers` | PK `(user_id FK, month FK month_closings)` · `tier enum (DIAMOND, GOLD, SILVER, NONE)` · `on_time_days int`, `required_days int` (snapshot lúc chốt) | FR-018 |
| `monthly_budgets` | PK `month date` · `budget_vnd bigint CHECK > 0` · `on_exceed enum (WARN, PAUSE_BOX)` | FR-041 |

**MOD-06, MOD-07**

| Table | Columns | FR |
|---|---|---|
| `telegram_links` | PK `user_id FK` · `chat_id bigint UNIQUE NOT NULL` · `linked_at` | FR-030 |
| `telegram_link_codes` | `user_id FK` · `code text UNIQUE NOT NULL` · `expires_at` · `used_at NULL` | FR-030 |
| `solace_items` | `name text UNIQUE NOT NULL` · `price_vnd int NOT NULL CHECK > 0` · `is_addon bool default false` · `availability enum (AVAILABLE, OUT_OF_STOCK)` · `active bool default true` | FR-039 |
| `redemptions` | `user_id FK` · `item_id FK` · `price_vnd_snapshot int`, `points_snapshot int CHECK > 0` (snapshot BR-029) · `status enum RedemptionStatus default HELD` · `qr_token text UNIQUE NOT NULL` · `expires_at` · `confirmed_by_id FK NULL`, `confirmed_at` · `local_date date` (ngày VN tạo phiếu, cho hạn mức 2/ngày) | FR-040 |

### 4.4 Data Dictionary

| Element | Values / format | Business meaning |
|---|---|---|
| `DeviceStatus` | PENDING, ACTIVE, REJECTED, REVOKED | Chờ duyệt, Đang dùng, Từ chối, Đã thu hồi |
| `RequestStatus` | PENDING, APPROVED, REJECTED, CANCELLED | Chờ duyệt, Đã duyệt, Từ chối, Đã hủy |
| `BoxStatus` | PENDING, CREDITED, CANCELLED | Treo, Đã cộng, Đã hủy |
| `RedemptionStatus` | HELD, DELIVERED, EXPIRED | Đang giữ, Đã giao, Hết hạn |
| `EventSource` | PASSKEY, DEVICE_EXCEPTION, CORRECTION, INCIDENT | Tự chấm, Ngoại lệ thiết bị, Bù công (BC), Sự cố (SC) — PROXY / Chấm hộ (CH) bỏ 16/11/2026 |
| `TxSource` | BOX, OVERTIME, STREAK, TIER, ADJUSTMENT, REDEMPTION | Hộp điểm, Dư công, Chuỗi 🔥 (nhãn "Chuỗi 🔥 ngày N"), Chuyên cần tháng, Điều chỉnh, Đổi quà |
| `Tier` | DIAMOND, GOLD, SILVER, NONE | 💎 Kim cương, 🥇 Vàng, 🥈 Bạc, Không xét |
| Ký hiệu ngày | X, M, ½, P, P½, CT, L, V; hậu tố ·BC ·CH ·SC | Theo PROPOSAL Phụ lục A.13 |
| Giá điểm | ⌈giá đ ÷ 100 ÷ 10⌉ × 10 | 17.000 đ → 170 điểm |
| `config` (`reward_rule_sets`) | `{ boxTiers[], monthlyBoxCap, jackpot{perUser, perCompany}, overtimeBrackets[], overtimeDailyCap, overtimeMonthlyCap, streakMilestones[], streakCycle, tiers{}, tierMinDays, firstMonthMinDays, pointValueVnd, totalMonthlyCap }` | Mặc định PROPOSAL Phụ lục A.4–A.7, A.12 |

### 4.5 Indexing Strategy

| Table | Index | Serves |
|---|---|---|
| `attendance_events` | `(user_id, work_date)`; `(work_date)` | Tính ngày, lịch cá nhân, bảng công tháng (NFR-001) |
| `point_transactions` | `(user_id, created_at desc)`; `(user_id, source, work_date)` | Ví, trần tháng, chênh lệch dư công, mốc chuỗi |
| `reward_boxes` | UNIQUE `(user_id, work_date)`; `(rule_set_id)` | Hộp trong ngày; đếm Jackpot tháng |
| `correction_requests`, `leave_requests`, `business_trip_requests` | `(status, created_at)`; `(user_id, status)` | Hàng chờ HR, đơn của tôi |
| `devices` | `(status)`; unique một phần §4.7 | Danh sách chờ duyệt |
| `redemptions` | `(user_id, local_date)`; `(status, expires_at)` | Hạn mức ngày, phiếu đang giữ |
| `selfies` | `(expires_at) WHERE deleted_at IS NULL` | Cron xoá |
| `audit_logs` | `(actor_id, created_at)`; `(target_type, target_id)` | Lọc nhật ký |

### 4.6 Normalization — chuẩn hóa (3NF, BCNF)

Mọi bảng nghiệp vụ đạt BCNF; ngoại lệ ghi ở cột Note.

| Table | Candidate keys | Key functional dependencies | Normal form | Note |
|---|---|---|---|---|
| `users` | `id`; `sso_subject`; `email`; `employee_code` | mỗi khoá → mọi thuộc tính | BCNF | |
| `user_roles` | `(user_id, role)` | — (toàn khoá) | BCNF | |
| `positions` | `id`; `name` | mỗi khoá → mọi thuộc tính | BCNF | |
| `companies` | `id`; `name` | mỗi khoá → mọi thuộc tính | BCNF | |
| `departments` | `id`; `(company_id, name)` | mỗi khoá → mọi thuộc tính | BCNF | `(id, company_id)` UNIQUE chỉ làm đích FK ghép |
| `devices` | `id`; `credential_id` | `credential_id → user_id, keys, status…` | BCNF | `transports` là danh sách chỉ đọc nguyên khối do WebAuthn trả, không lọc/ràng buộc → không vi phạm 1NF thực chất [Giả định]; `user_agent` snapshot |
| `webauthn_challenges` | `id`; `challenge` | `challenge → user_id, purpose, expires_at, used_at` | BCNF | |
| `device_exceptions` | `id` | `id → user_id, khoảng, lý do` | BCNF | |
| `policy_versions` | `id`; `version` | `version → content_md, effective_from` | BCNF | |
| `policy_acceptances` | `id`; `(user_id, policy_version_id)` | `(user_id, policy_version_id) → accepted_at` | BCNF | |
| `office_networks` | `id`; `cidr` | `cidr → kind, label` | BCNF | |
| `calendar_days` | `date` | `date → kind, name` | BCNF | |
| `attendance_events` | `id`; `idempotency_key` | `id → user_id, kind, occurred_at, source…`; `occurred_at → work_date` | BCNF | `work_date` là **generated column** (`GENERATED ALWAYS AS … STORED`) từ `occurred_at` theo giờ VN — được phép theo chuẩn; nếu PostgreSQL không chấp nhận biểu thức múi giờ cho generated column thì dùng cột thường + kiểm ở code + test [Chưa xác nhận — kiểm khi init-project] |
| `selfies` | `id`; `attendance_event_id`; `object_key` | `attendance_event_id → object_key, size, expires_at` | BCNF | `expires_at` = `created_at + 60 ngày` lưu sẵn để index cron — giá trị suy ra từ cột cùng dòng → dùng generated column |
| `incidents` / `incident_users` | `id` / `(incident_id, user_id)` | `id → khoảng, phạm vi` | BCNF | |
| `error_reports` | `id` | `id → …` | BCNF | `client_info` snapshot JSON không lọc |
| `correction_requests`, `leave_requests`, `business_trip_requests` | `id`; `idempotency_key` | `id → …` | BCNF | |
| `greetings` | `id` | `id → kind, text, active` | BCNF | |
| `reward_rule_sets` | `id`; `version`; `effective_from` | `version → config, effective_from` | BCNF* | `config jsonb` — ngoại lệ 1NF có chủ đích, đọc nguyên khối — ADR-009 |
| `reward_boxes` | `id`; `(user_id, work_date)` | `(user_id, work_date) → tier, points_drawn, status, rule_set_id` | BCNF | |
| `point_transactions` | `id`; `reward_box_id`; `redemption_id` | `id → user_id, amount, source…` | BCNF | Số dư **không lưu** (ADR-007) |
| `month_closings` | `month` | `month → closed_at` | BCNF | |
| `monthly_tiers` | `(user_id, month)` | `(user_id, month) → tier, on_time_days, required_days` | BCNF | Snapshot lúc chốt (A-51) — không phải vi phạm |
| `monthly_budgets` | `month` | `month → budget_vnd, on_exceed` | BCNF | |
| `telegram_links` | `user_id`; `chat_id` | `user_id → chat_id` | BCNF | |
| `telegram_link_codes` | `id`; `code` | `code → user_id, expires_at, used_at` | BCNF | |
| `solace_items` | `id`; `name` | `name → price_vnd, is_addon, availability` | BCNF | Giá điểm tính khi đọc |
| `redemptions` | `id`; `qr_token` | `id → user_id, item_id, snapshots, status…` | BCNF | `price_vnd_snapshot`, `points_snapshot` là snapshot; `local_date` generated từ `created_at` |
| `audit_logs` | `id` | `id → …` | BCNF | `target_type/target_id` đa hình — ngoại lệ được phép cho `audit_logs` |

### 4.7 Data Integrity — toàn vẹn dữ liệu

| Type | Table | Constraint | Rule (BR / BRD) |
|---|---|---|---|
| Entity | `devices` | `UNIQUE (user_id) WHERE status = 'ACTIVE'`; `UNIQUE (user_id) WHERE status = 'PENDING'` | BR-002; UC-002 E4 |
| Entity | `attendance_events` | `UNIQUE (user_id, work_date) WHERE kind = 'IN' AND voided_at IS NULL`; `UNIQUE (idempotency_key)` | BR-006; UC-003 E5 |
| Entity | `point_transactions` | `UNIQUE (reward_box_id)`; `UNIQUE (redemption_id)`; `UNIQUE (user_id, period_month) WHERE source = 'TIER'`; `UNIQUE (user_id, work_date, streak_level) WHERE source = 'STREAK'` | BR-011, BR-014, BR-015, BR-029 không ghi trùng |
| Referential | Mọi FK | `ON DELETE RESTRICT`; `CASCADE` chỉ `incident_users → incidents`; `selfies → attendance_events` RESTRICT | Không xoá dữ liệu có lịch sử |
| Domain | `point_transactions` | `CHECK (amount <> 0)`; `CHECK (source <> 'ADJUSTMENT' OR reason IS NOT NULL)`; `CHECK ((source = 'REDEMPTION') = (amount < 0) OR source = 'ADJUSTMENT')` | BR-017 |
| Domain | `device_exceptions` | `CHECK (valid_to > valid_from AND valid_to <= valid_from + interval '14 days')` | BR-018, A-43 |
| Domain | `attendance_events` | `CHECK (source NOT IN ('PASSKEY') OR device_id IS NOT NULL)` (CHECK lý do chấm hộ gỡ cùng PROXY — 16/11/2026) | BR-003 |
| Domain | `correction_requests` | `CHECK (requested_in_at IS NOT NULL OR requested_out_at IS NOT NULL)` | BR-022 |
| Domain | Đơn (3 bảng) | `CHECK (status <> 'REJECTED' OR review_note IS NOT NULL)`; `CHECK (from_date <= to_date)` | BR-027, BR-025, BR-026 |
| Domain | `leave_requests` | `CHECK (part = 'FULL' OR from_date = to_date)` | BR-025 |
| Domain | `incidents` | `CHECK (ends_at > starts_at)` | BR-024 |
| Domain | `calendar_days` | `CHECK (kind <> 'MAKEUP_WORKDAY' OR ISODOW IN (6,7))`; `CHECK (kind <> 'COMPENSATORY_OFF' OR ISODOW BETWEEN 1 AND 5)`; tên 1–100 ký tự | BR-009 |
| Domain | `solace_items`, `redemptions`, `monthly_budgets` | `CHECK (price_vnd > 0)`, `CHECK (points_snapshot > 0)`, `CHECK (budget_vnd > 0)` | BR-029, BR-030 |
| Business | `leave_requests` | `EXCLUDE USING gist (user_id WITH =, daterange(from_date, to_date, '[]') WITH &&) WHERE (status IN ('PENDING','APPROVED'))` | BR-025 không trùng |
| Business | `business_trip_requests` | `EXCLUDE` như trên | BR-026 |
| Business | `device_exceptions` | `EXCLUDE USING gist (user_id WITH =, tstzrange(valid_from, valid_to) WITH &&) WHERE (revoked_at IS NULL)` | Một ngoại lệ hiệu lực mỗi lúc |
| Business | `audit_logs`, `point_transactions` | Trigger `BEFORE UPDATE OR DELETE` → `RAISE EXCEPTION` | BR-017, FR-004 (ADR-014) |

- **Delete policy:** không xoá cứng dữ liệu nghiệp vụ; trạng thái thay cho xoá (thiết bị thu hồi, đơn hủy, `voided_at`); selfie xoá object và đặt `deleted_at` (BR-020); `telegram_links` xoá cứng khi hủy liên kết (dữ liệu cá nhân).
- CHECK, EXCLUDE, unique một phần, generated column, trigger: viết SQL trong migration (`prisma migrate dev --create-only`), ghi chú `///` trong schema.

### 4.8 Transactions & Concurrency — giao dịch và ACID

Mọi thao tác ghi điểm khoá dòng `users` của người nhận (`SELECT … FOR UPDATE`) làm mutex theo người (ADR-008), nên kiểm trần, số dư, hạn mức trên dữ liệu đã khoá.

| Operation | API / FR | Tables written | Isolation & concurrency control | On conflict |
|---|---|---|---|---|
| Đăng ký thiết bị | API-007 / FR-005, FR-021 | `webauthn_challenges`, `devices` | READ COMMITTED; tiêu challenge có điều kiện; hủy PENDING cũ + tạo mới trong một tx | `CHALLENGE_EXPIRED`; `CONFLICT` (unique) |
| Duyệt thiết bị | API-009 / FR-006 | `devices`, `audit_logs` | Cập nhật có điều kiện `status='PENDING'`; thu hồi ACTIVE cũ trước, rồi kích hoạt (unique một phần giữ BR-002) | `INVALID_STATE`, `SELF_ACTION_FORBIDDEN` |
| Chấm vào | API-016 / FR-008, FR-014, FR-022 | `webauthn_challenges`, `attendance_events`, `selfies`, `reward_boxes` | Upload selfie **trước** tx; tx: `users FOR UPDATE`; tiêu challenge; chèn IN (unique); quay hộp: đọc tổng tháng, Jackpot dưới `pg_advisory_xact_lock(hashtext('jackpot:'||YYYY-MM))`; timeout 10 s | `ALREADY_CHECKED_IN` (unique), `CHALLENGE_EXPIRED`; rollback hết |
| Chấm ra | API-016 / FR-009, FR-014 → FR-016 | `webauthn_challenges`, `attendance_events`, `reward_boxes`, `point_transactions` | `users FOR UPDATE`; chèn OUT; `computeDay`; hộp có điều kiện; dư công chèn chênh lệch; mốc chuỗi theo unique một phần; `applyCaps` | rollback hết |
| Duyệt / từ chối đơn | API-033 / FR-026 | đơn, `attendance_events`, `point_transactions`, `audit_logs` | Cập nhật có điều kiện `status='PENDING'`; `users FOR UPDATE` của người tạo đơn; chèn CORRECTION, đặt `voided_at` sự kiện bị thay; tính lại mốc chuỗi | `INVALID_STATE`, `REASON_REQUIRED`, `SELF_ACTION_FORBIDDEN` |
| Tạo đơn nghỉ / công tác | API-030, API-031 / FR-033, FR-034 | đơn | `users FOR UPDATE`; kiểm trùng chéo bảng còn lại; `EXCLUDE` giữ trùng cùng bảng | `REQUEST_OVERLAP` (cả khi `EXCLUDE` báo lỗi 23P01) |
| Tạo đơn bù công | API-029 / FR-025 | `correction_requests` | Một dòng; idempotency | `CONFLICT` |
| Khai báo sự cố | API-026 / FR-028 | `incidents`, `incident_users`, `attendance_events`, `audit_logs` | Một tx; khoá `users` theo `id` tăng dần (tránh deadlock) | rollback hết |
| Chốt tháng | FR-018 | `month_closings`, `monthly_tiers`, `point_transactions` | `pg_advisory_xact_lock(hashtext('close:'||YYYY-MM))`; `INSERT month_closings … ON CONFLICT DO NOTHING` (0 dòng → dừng); unique một phần TIER | Không cộng trùng |
| Điều chỉnh điểm tay | API-040 / FR-019 | `point_transactions`, `audit_logs` | `users FOR UPDATE` | `SELF_ACTION_FORBIDDEN`, `REASON_REQUIRED` |
| Tạo phiếu đổi quà | API-049 / FR-040 | `redemptions` | `users FOR UPDATE`; kiểm khả dụng, hạn mức 2/ngày, món còn hàng | `INSUFFICIENT_POINTS`, `DAILY_REDEMPTION_LIMIT`, `ITEM_UNAVAILABLE` |
| Xác nhận phiếu | API-050 / FR-040 | `redemptions`, `point_transactions` | `UPDATE … SET status='DELIVERED' WHERE qr_token=$1 AND status='HELD' AND expires_at>now()`; 0 dòng → đọc lại để báo đúng mã; chèn giao dịch âm (unique `redemption_id`) | `VOUCHER_USED`, `VOUCHER_EXPIRED` |
| Liên kết Telegram | API-045 / FR-030 | `telegram_link_codes`, `telegram_links` | Tiêu mã có điều kiện; upsert link | `LINK_CODE_EXPIRED` |
| Lưu quy tắc điểm | API-037 / FR-020 | `reward_rule_sets`, `audit_logs` | Một dòng; `effective_from` UNIQUE | `RULES_LIMIT_EXCEEDED`, `CONFLICT` |

- **Durability:** chỉ báo thành công sau khi commit; giữ cấu hình ghi bền mặc định.
- **Idempotency:** `idempotency_key` UNIQUE trên `attendance_events` (API-016) và các bảng đơn (API-029 → API-031); trùng → trả kết quả cũ.
- **Không gọi bên ngoài trong transaction:** selfie upload trước; Telegram sau commit.

### 4.9 Migration & Data Lifecycle

- **Migration:** mọi thay đổi schema qua Prisma migration; CHECK, EXCLUDE, unique một phần, generated column, trigger viết SQL trong migration; mỗi epic thêm migration của nó; không sửa migration đã chạy trên Production.
- **Seed & legacy data:** dev seed một user thử cho mỗi role; Production seed: lễ 2026–2027 (FR-012), `reward_rule_sets` v1 theo PROPOSAL Phụ lục A (FR-020), kho lời chúc mặc định, danh mục Solace theo Phụ lục B (Phase 4); dữ liệu máy cũ: không nhập (Q-23).
- **Backup & retention:** sao lưu PostgreSQL hằng ngày trên Coolify, giữ 30 ngày (A-48); selfie 60 ngày (BR-020); dữ liệu chấm công, đơn, điểm, nhật ký tối thiểu 2 năm (A-52); `webauthn_challenges`, `telegram_link_codes` đã dùng/hết hạn xoá khi quá 7 ngày [Giả định].

---

## 5. API DESIGN — THIẾT KẾ API

### 5.1 API Architecture

Server Actions cho thao tác ghi và truy vấn từ giao diện; Route Handlers cho đăng nhập SSO, webhook Telegram, xuất Excel, cron và `api/health`; không có public API cho bên thứ ba.

### 5.2 API Conventions

- **Naming:** action `verbNoun` (`submitCheck`); route REST kebab-case.
- **Response:** `{ ok: true, data }` hoặc `{ ok: false, error: { code, message, fields? } }`.
- **Idempotency:** `idempotencyKey` do client sinh cho API-016, API-029 → API-031, API-049.
- **Pagination, sorting, filtering:** 20 dòng; mặc định `created_at desc`; bảng công lọc theo tháng và tên.

### 5.3 API Endpoint Specifications

| ID | Endpoint / action | Method | Description | Request | Response | Permission | FR |
|---|---|---|---|---|---|---|---|
| API-001 | `/api/auth/login`, `/api/auth/callback`, `/api/auth/logout` | GET | Fado SSO BFF | — | Cookie phiên | Public | FR-001 |
| API-002 | `listUsers` | Server Action | Danh sách người dùng + vai trò | `{ q?, page }` | `{ items }` | PER-014 | FR-002 |
| API-003 | `setUserRoles` | Server Action | Gán vai trò | `{ userId, roles[] }` | `{ roles }` | PER-014 | FR-002 |
| API-004 | ~~`updateUserProfile`~~ — thay bằng API-058 (HR, 16/11/2026) | — | — | — | — | — | — |
| API-005 | `listAuditLogs` | Server Action | Nhật ký | `{ actorId?, action?, from?, to?, page }` | `{ items }` | PER-016 | FR-004 |
| API-006 | `startDeviceRegistration` | Server Action | Options đăng ký Passkey | — | `PublicKeyCredentialCreationOptions` | PER-002 | FR-005 |
| API-007 | `finishDeviceRegistration` | Server Action | Lưu thiết bị PENDING | `{ attestation, deviceKeyJwk?, label }` | `{ deviceId, status }` | PER-002 | FR-005, FR-021 |
| API-008 | `listDevices` | Server Action | Thiết bị chờ duyệt / đang dùng | `{ status?, page }` | `{ items }` | PER-003 | FR-006 |
| API-009 | `approveDevice` | Server Action | Duyệt | `{ deviceId }` | `{ status }` | PER-003 | FR-006 |
| API-010 | `rejectDevice` | Server Action | Từ chối | `{ deviceId, note }` | `{ status }` | PER-003 | FR-006 |
| API-011 | `revokeDevice` | Server Action | Thu hồi | `{ deviceId, note }` | `{ status }` | PER-003 | FR-006 |
| API-012 | `grantDeviceException` | Server Action | Bật ngoại lệ | `{ userId, days ≤ 14, reason }` | `{ validTo }` | PER-004 | FR-007 |
| API-013 | `revokeDeviceException` | Server Action | Thu hồi ngoại lệ | `{ exceptionId }` | `{ ok }` | PER-004 | FR-007 |
| API-014 | `acceptPolicy` | Server Action | Đồng ý nội quy | `{ policyVersionId }` | `{ acceptedAt }` | PER-001 | FR-024 |
| API-015 | `startCheck` | Server Action | Kiểm điều kiện, cấp challenge | `{ kind: IN \| OUT }` | `{ challengeOptions, mode: PASSKEY \| EXCEPTION, needSelfie }` | PER-001 | FR-008, FR-009, FR-010 |
| API-016 | `submitCheck` | Server Action (FormData) | Ghi lần chấm | `{ kind, assertion?, deviceSignature?, selfie?, idempotencyKey }` | `{ event, day, greeting, box?, overtime?, streak, milestone? }` | PER-001 | FR-008, FR-009, FR-013 → FR-016, FR-021, FR-022 |
| API-017 | `getTodayStatus` | Server Action | Trạng thái hôm nay cho SCR-002 | — | `{ events, day, box, streak, tierPreview }` | PER-001 | FR-008, FR-016, FR-017 |
| API-018 | `upsertOfficeNetwork` | Server Action | Thêm/sửa dải IP | `{ id?, cidr, kind, label }` | `{ item }` | PER-015 | FR-010 |
| API-019 | `deleteOfficeNetwork` | Server Action | Xoá dải IP | `{ id }` | `{ ok }` | PER-015 | FR-010 |
| API-020 | `GET /api/whoami-ip` | GET | IP server thấy (chẩn đoán T-02) | — | `{ ip, matched: ALLOW \| BLOCK \| NONE }` | Đăng nhập | FR-010 |
| API-021 | `upsertCalendarDay` | Server Action | Ngày lễ / nghỉ bù / làm bù | `{ date, kind, name }` | `{ item }` | PER-015 | FR-012 |
| API-022 | `deleteCalendarDay` | Server Action | Xoá ngày | `{ date }` | `{ ok }` | PER-015 | FR-012 |
| API-023 | `getSelfieUrl` | Server Action | URL ảnh 5 phút | `{ eventId }` | `{ url }` / `SELFIE_EXPIRED` | PER-009 | FR-023 |
| API-024 | `POST /api/cron/purge-selfies` | POST | Xoá ảnh quá 60 ngày, object mồ côi | Bearer `CRON_SECRET` | `{ deleted }` | Cron | FR-023 |
| API-025 | ~~`proxyCheck`~~ | — | ~~HR chấm hộ~~ — **Bỏ 16/11/2026** | — | — | — | ~~FR-027~~ |
| API-026 | `createIncident` | Server Action | Khai báo sự cố + bù hàng loạt | `{ startsAt, endsAt, scope, userIds?, inTime?, outTime?, description }` | `{ incidentId, affected }` | PER-008 | FR-028 |
| API-027 | `submitErrorReport` | Server Action | Báo lỗi chấm công | `{ message, lastErrorCode?, clientInfo }` | `{ id }` | PER-020 | FR-029 |
| API-028 | `listErrorReports` / `markErrorReportHandled` | Server Action | HR xem, đánh dấu | `{ page }` / `{ id }` | `{ items }` | PER-020 | FR-029 |
| API-029 | `submitCorrectionRequest` | Server Action | Đơn bù công | `{ workDate, inAt?, outAt?, reason, idempotencyKey }` | `{ id, status }` | PER-005 | FR-025 |
| API-030 | `submitLeaveRequest` | Server Action | Đơn nghỉ phép | `{ fromDate, toDate, part, leaveType, reason, idempotencyKey }` | `{ id, status }` | PER-005 | FR-033 |
| API-031 | `submitBusinessTripRequest` | Server Action | Đơn công tác | `{ fromDate, toDate, destination, purpose, idempotencyKey }` | `{ id, status }` | PER-005 | FR-034 |
| API-032 | `cancelRequest` | Server Action | Hủy đơn đang chờ | `{ type, id }` | `{ status }` | PER-005 | FR-026 |
| API-033 | `reviewRequest` | Server Action | Duyệt / từ chối | `{ type, id, decision, note? }` | `{ status }` | PER-006 | FR-026 |
| API-034 | `listPendingRequests` | Server Action | Hàng chờ của quản lý trực tiếp (Team) | `{ managerId, type? }` | `{ items }` | PER-006 | FR-026, FR-048 |
| API-035 | `listMyRequests` | Server Action | Đơn của tôi | `{ page }` | `{ items }` | PER-005 | FR-025, FR-033, FR-034 |
| API-036 | `getMyRewards` | Server Action | Ví, lịch sử, chuỗi, hạng | `{ page }` | `{ balance, available, history, streak, tier }` | PER-012 | FR-016, FR-017, FR-019 |
| API-037 | `saveRewardRuleSet` | Server Action (dùng bởi seed; UI sau hạn) | Lưu quy tắc mới | `{ config, effectiveFrom }` | `{ version }` | PER-015 | FR-020 |
| API-038 | `upsertGreeting` | Server Action | Thêm/sửa câu chúc | `{ id?, kind, text, active }` | `{ item }` | PER-015 | FR-013 |
| API-039 | `deleteGreeting` | Server Action | Tắt câu chúc | `{ id }` | `{ ok }` | PER-015 | FR-013 |
| API-040 | `adjustPoints` | Server Action | Điều chỉnh điểm tay | `{ userId, amount, reason }` | `{ txId }` | PER-013 | FR-019 |
| API-041 | `getMyCalendar` | Server Action | Lịch công tháng của tôi | `{ month }` | `{ days[] }` | PER-010 | FR-035 |
| API-042 | `getTimesheet` | Server Action | Bảng công tháng | `{ month, q? }` | `{ rows[] }` | PER-011 | FR-036 |
| API-043 | `GET /api/timesheet/export?month=YYYY-MM` | GET | File Excel 2 sheet | — | `.xlsx` | PER-011 | FR-037 |
| API-044 | `createTelegramLinkCode` | Server Action | Link kết nối | — | `{ url, expiresAt }` | PER-021 | FR-030 |
| API-045 | `POST /api/telegram/webhook` | POST | `/start`, `/stop`, callback "Không phải tôi" | Update Telegram; header secret | `200` | Telegram (secret) | FR-030, FR-031 |
| API-046 | `unlinkTelegram` | Server Action | Hủy kết nối | — | `{ ok }` | PER-021 | FR-030 |
| API-047 | `upsertSolaceItem` | Server Action | Quản lý món | `{ id?, name, priceVnd, isAddon, active }` | `{ id }` | PER-017 (Quản lý Solace) | FR-039 |
| API-048 | `setItemAvailability` | Server Action | Còn / Tạm hết | `{ id, availability }` | `{ id }` | PER-017 (Quản lý Solace) | FR-039 |
| API-049 | `createRedemption` | Server Action | Tạo phiếu QR | `{ itemId, idempotencyKey }` | `{ id, qrToken, expiresAt, points }` | PER-018 | FR-040 |
| API-050 | `confirmRedemption` | Server Action | Quầy xác nhận | `{ qrToken }` | `{ status, item, user }` | PER-018 | FR-040 |
| API-051 | `listSolaceItems` | Server Action | Danh mục + giá điểm | — | `{ items }` | PER-018 | FR-039 |
| API-052 | `getCostReport` | Server Action | Báo cáo tháng | `{ month }` | `{ issuedBySource, redeemed, costVnd, topItems, budgetPct }` | PER-019 | FR-041 |
| API-053 | `upsertMonthlyBudget` | Server Action | Ngân sách tháng | `{ month, budgetVnd, onExceed }` | `{ item }` | PER-015 | FR-041 |
| API-054 | `GET /api/health` | GET | Healthcheck Coolify | — | `{ status }` | Public | — |
| API-055 | `saveWorkSchedule` | Server Action | HR đặt giờ làm việc từ một ngày (M12-02) | `{ effectiveFrom, checkOpen, workStart, lateLimit, lunchStart, lunchEnd, workEnd, checkClose, note? }` ("HH:mm") | `{ id, effectiveFrom }` hoặc lỗi kèm `field` | PER-011 | FR-011, FR-008 |
| API-056 | `deleteWorkSchedule` | Server Action | Xoá bộ giờ chưa tới ngày áp dụng | `{ id }` | `{ ok }` | PER-011 | FR-011 |
| API-057 | `listEmployees` / `listOrganization` | Server (đọc ở SCR-024, SCR-025) | Nhân viên + công ty, phòng ban, vị trí, manager, onboarding, có thiết bị; danh mục tổ chức | — | `{ items }` | PER-022 | FR-048 |
| API-058 | `updateEmployee` | Server Action | Lưu nháp / Hoàn tất onboarding / sửa thông tin | `{ userId, companyId, departmentId, positionId, managerId, employeeCode, complete? }` | `{ onboarded }` / lỗi theo ô | PER-022 | FR-048 |
| API-059 | `upsertPosition` | Server Action | Thêm / đổi tên chức vụ | `{ id?, name }` | `{ id }` | PER-022 | FR-048 |
| API-060 | `deletePosition` | Server Action | Xoá chức vụ không còn ai giữ | `{ id }` | `{ id }` / `CONFLICT` | PER-022 | FR-048 |
| API-061 | `upsertCompany` | Server Action | Thêm / đổi tên công ty | `{ id?, name }` | `{ id }` | PER-022 | FR-048 |
| API-062 | `deleteCompany` | Server Action | Xoá công ty không còn người, phòng ban | `{ id }` | `{ id }` / `CONFLICT` | PER-022 | FR-048 |
| API-063 | `upsertDepartment` | Server Action | Thêm / sửa phòng ban, trưởng phòng | `{ id?, companyId, name, headId }` | `{ id }` | PER-022 | FR-048 |
| API-064 | `deleteDepartment` | Server Action | Xoá phòng ban không còn người | `{ id }` | `{ id }` / `CONFLICT` | PER-022 | FR-048 |
| API-065 | `getHonorBoard` | Hàm server (SCR-026) | Vinh danh tháng: tháng này tạm tính + tháng đã chốt gần nhất | `{ today, meId }` | `{ current, closed }` mỗi phần `{ month, honorees[{ name, initials, unit, isMe }], hiddenCount, diamondCount, companyOnTimeRate, me }` | Đã đăng nhập | FR-051 |
| API-066 | `setHonorHidden` | Server Action | Ẩn / hiện tên mình trên Vinh danh tháng | `{ hidden }` | `{ hidden }` | Owner (chính mình) | FR-051 |
| API-067 | `voidAttendanceEvent` | Server Action | HR / Admin gỡ lần chấm nhầm (gỡ IN → gỡ luôn OUT cùng ngày), bắt buộc lý do, nhật ký `attendance_event.void` | `{ eventId, reason }` | `{ voided }` | PER-023 (trừ của mình); không gỡ ngày thuộc kỳ đã chốt (`PERIOD_LOCKED`) | FR-053 |
| API-068 | `passwordLogin` | Server Action (form SCR-001) | Đăng nhập email + mật khẩu → cookie access token 12 giờ → về `returnTo` | `FormData { email, password, returnTo }` | redirect / `{ error }` | Public (`AUTH_PASSWORD_LOGIN=1`) | FR-054 |
| API-069 | `saveAssignment` | Server Action | Thêm / sửa phân công (công ty, phòng ban / bộ phận, vị trí, quản lý, nơi làm việc, loại hình, ngày vào làm, chính) | `{ id?, userId, companyId, departmentId, positionId, managerId, workLocationId, employmentType, startDate, isPrimary }` | `{ id }` | `employee.manage` (trừ của mình) | FR-057 |
| API-070 | `POST /api/auth/token` | Route Handler | Cấp access token cho ứng dụng khác (Bearer) | `{ email, password }` | `{ access_token, token_type: "Bearer", expires_in: 43200 }`; 401 / 429 / 403 | Public (`AUTH_PASSWORD_LOGIN=1`) | FR-054 |
| API-071 | `changePassword` | Server Action | Tự đổi mật khẩu (đúng mật khẩu cũ) → `token_version + 1`, ký lại cookie | `{ current, next }` | `{ ok }` | Owner | FR-055 |
| API-072 | `GET /api/auth/me` | Route Handler | Người dùng của token (cookie / Bearer): vai trò, quyền | — | `{ id, email, fullName, roles, permissions, attendanceExempt }`; 401 | Đã đăng nhập | FR-054, FR-056 |
| API-073 | `createUser` | Server Action | Tạo tài khoản email + mật khẩu tạm | `{ email, fullName, employeeCode, password }` | `{ id }` | `user.create` | FR-055 |
| API-074 | `resetPassword` | Server Action | Đặt lại mật khẩu, thu hồi token cũ | `{ userId, password }` | `{ ok }` | `user.manage` (trừ của mình) | FR-055 |
| API-075 | `setUserDisabled` | Server Action | Khoá / mở tài khoản (khoá → thu hồi token) | `{ userId, disabled }` | `{ ok }` | `user.manage` (trừ của mình) | FR-055 |
| API-076 | `saveRole` | Server Action | Tạo / sửa vai trò và quyền | `{ id?, code?, name, description, permissions[] }` | `{ id }` | `roles.manage` | FR-056 |
| API-077 | `deleteRole` | Server Action | Xoá vai trò tự tạo không còn ai giữ | `{ id }` | `{ ok }` | `roles.manage` | FR-056 |
| API-078 | `deleteAssignment` | Server Action | Xoá phân công (xoá phân công chính → phân công cũ nhất thành chính; đã onboarding phải còn ≥ 1) | `{ id }` | `{ id }` | `employee.manage` (trừ của mình) | FR-057 |
| API-079 | `upsertWorkLocation`, `deleteWorkLocation` | Server Action | Danh mục nơi làm việc | `{ id?, name, address }` / `{ id }` | `{ id }` | `employee.manage` | FR-057 |

### 5.4 API Validation Rules

Validate bằng zod ở server (bắt buộc) và client (trải nghiệm); quy tắc từ §2.7; từ chối trường không khai báo; ảnh selfie: `image/jpeg|png|webp`, ≤ 1 MB sau nén.

### 5.5 API Authorization

Mỗi action gọi `requireRole()` theo cột Permission và `scopeWhere()` (§3.4) trước khi đọc/ghi; action có "(trừ của mình)" gọi `assertNotSelf()`. API-024 kiểm `CRON_SECRET`; API-045 kiểm `TELEGRAM_WEBHOOK_SECRET` và HMAC của callback.

### 5.6 Error Handling

| Code | HTTP | Meaning | User message |
|---|---|---|---|
| `VALIDATION_ERROR` | 400 | Dữ liệu vào không hợp lệ | Lỗi tại từng trường |
| `UNAUTHENTICATED` | 401 | Chưa đăng nhập | Chuyển tới trang đăng nhập |
| `FORBIDDEN` | 403 | Không đủ quyền | "Bạn không có quyền thực hiện thao tác này" |
| `SELF_ACTION_FORBIDDEN` | 403 | BR-001 | "Không được tự duyệt cho chính mình" |
| `NOT_FOUND` | 404 | Không có / ngoài phạm vi | "Không tìm thấy" |
| `NOT_OFFICE_NETWORK` | 403 | BR-005 | "Bạn chưa kết nối Wi-Fi Fado (đang dùng 4G hoặc VPN?)" |
| `POLICY_NOT_ACCEPTED` | 403 | BR-021 | "Bạn cần đọc và đồng ý nội quy chấm công" |
| `DEVICE_NOT_REGISTERED` · `DEVICE_PENDING` · `DEVICE_REVOKED` | 403 | BR-003 | "Thiết bị chưa đăng ký" · "Thiết bị đang chờ HR duyệt" · "Thiết bị đã bị thu hồi" |
| `DEVICE_EXCEPTION_EXPIRED` | 403 | BR-018 | "Ngoại lệ thiết bị đã hết hạn — đăng ký thiết bị hoặc liên hệ HR" |
| `DEVICE_KEY_INVALID` | 403 | BR-019 | "Thiết bị chưa được đăng ký" |
| `PASSKEY_VERIFY_FAILED` · `CHALLENGE_EXPIRED` | 401 | BR-004 | "Xác thực thất bại, vui lòng thử lại" |
| `ALREADY_CHECKED_IN` | 409 | BR-006 | "Bạn đã chấm vào lúc hh:mm" |
| `NOT_CHECKED_IN` | 409 | UC-004 E1 | "Bạn chưa chấm vào hôm nay — tạo đơn bù công" |
| `REQUEST_DEADLINE_PASSED` · `TIME_OUT_OF_RANGE` | 422 | BR-022 | "Đã quá 3 ngày làm việc" · "Giờ phải trong 07:30–20:00" |
| `REQUEST_OVERLAP` | 409 | BR-025, BR-026 | "Trùng ngày với đơn khác" (kèm đơn bị trùng) |
| `REASON_REQUIRED` | 422 | BR-027 | "Vui lòng nhập lý do" |
| `RULES_LIMIT_EXCEEDED` | 422 | BR-016 | "Vượt giới hạn cứng: …" |
| `INSUFFICIENT_POINTS` · `DAILY_REDEMPTION_LIMIT` · `ITEM_UNAVAILABLE` | 422 | BR-029 | "Chưa đủ điểm" · "Tối đa 2 món mỗi ngày" · "Món đã tạm hết" |
| `VOUCHER_USED` · `VOUCHER_EXPIRED` | 409 | BR-029 | "Phiếu đã dùng" · "Phiếu đã hết hạn" |
| `LINK_CODE_EXPIRED` | 410 | BR-028 | "Mã hết hạn, vui lòng tạo lại" |
| `SELFIE_EXPIRED` | 410 | BR-020 | "Ảnh đã hết hạn lưu" |
| `CONFLICT`, `INVALID_STATE` | 409 | Trùng dữ liệu, sai trạng thái | Câu cụ thể theo quy tắc |
| `INTERNAL_ERROR` | 500 | Lỗi không lường trước | "Có lỗi, vui lòng thử lại"; chi tiết chỉ ghi log |

### 5.7 API Versioning

Không áp dụng — Server Actions triển khai cùng giao diện; webhook Telegram theo định dạng của Telegram; không có API cho bên thứ ba.

---

## 6. ENGINEERING STANDARDS — QUY CHUẨN PHÁT TRIỂN

### 6.1 Project Structure Rules

Theo mẫu A của FDVC-T09 (fullstack Next.js): không có `src/`; `app/` chỉ chứa route, layout và gọi vào `features/`; cấu hình môi trường ở `lib/env.ts`. Riêng: `app/(employee)` mobile-first, `app/(back-office)/hr`, `/admin`, `/solace`.

### 6.2 Module & Package Layout Rules

Mỗi module là `features/<module>/`; module khác chỉ dùng phần export công khai; `engine/` (attendance, rewards) là hàm thuần nhận dữ liệu đã đọc, không gọi Prisma, để unit test theo AC.

### 6.3 Naming Conventions

| Item | Convention |
|---|---|
| Bảng, cột database | `snake_case`; bảng là danh từ số nhiều |
| Prisma model | `PascalCase` số ít, map bằng `@@map` |
| Component React | `PascalCase`; tên file `kebab-case.tsx` |
| Server action, hàm | `camelCase` dạng `verbNoun` |
| Role, enum | `UPPER_SNAKE_CASE` |
| Route | `kebab-case`, danh từ số nhiều |
| Commit | Conventional Commits `type(scope): description` |

### 6.4 Coding Standards

TypeScript strict, không `any`; ESLint theo Next.js; mặc định Server Component. Riêng: **không dùng `new Date()` để suy ra ngày công** — mọi phép tính ngày/giờ qua `lib/time.ts` (`toWorkDate()`, `localTime()`) theo `APP_TIMEZONE` (BR-031); số ngẫu nhiên điểm chỉ dùng `crypto.randomInt` ở server.

### 6.5 Database Design Rules

- **Chuẩn hóa:** mọi bảng nghiệp vụ đạt BCNF (§4.6); không cột danh sách, JSON chứa dữ liệu cần lọc (ngoại lệ có ADR-009); không chép cột từ bảng khác trừ `snapshot`; lưu giá trị suy ra phải có ADR.
- **Toàn vẹn:** mọi quan hệ có FK (`Restrict`); khoá nghiệp vụ có `UNIQUE`; CHECK / EXCLUDE ở database.
- **Transaction:** theo §4.8; ghi điểm luôn khoá `users`; không gọi bên ngoài trong transaction; timeout 10 s.
- Mọi bảng có `id` (uuid), `created_at`, `updated_at`; điểm là số nguyên; tiền là số nguyên đồng; thời gian `timestamptz` (UTC), ngày công `date` theo giờ Việt Nam.

### 6.6 API Design Rules

Theo §5.2; mọi thao tác ghi có idempotency khi bấm lặp được; không trả dữ liệu ngoài phạm vi §3.4; không trả IP đầy đủ, object key selfie, `credential_public_key` ra client.

**Phân trang danh sách (PO 17/11/2026 — bắt buộc):** hàm đọc danh sách có thể dài ra **không** dùng `take: N` cắt cứng mà nhận `page` và trả `Paged<T>` (`{ items, total, page, pageSize, pages }`) qua `lib/pagination.ts`: database — `count` + `pageWindow()` (`skip/take`, trang vượt → trang cuối); danh sách gộp nhiều bảng (đơn từ 4 bảng) — đếm tổng từng bảng, lấy `skip + pageSize` dòng đầu mỗi bảng cùng thứ tự rồi trộn và cắt; danh sách đã tính trong bộ nhớ (lịch công, ngoại lệ, lọc tại server) — `paginate()`. Bảng công tính ngày công chỉ cho người của trang (`timesheet({ page })`), xuất Excel không truyền `page` để lấy đủ. Cỡ trang `PAGE_SIZE`: mobile 10, khu quản lý 20, bảng công 30. Trang đọc `?page` bằng `pageParam()`, tạo link bằng `pageHref()` (giữ bộ lọc). Test: `tests/pagination.test.ts`, `tests/pagination.db.test.ts`.

### 6.7 Error Handling Standards

Mã lỗi theo §5.6; người dùng chỉ thấy câu dễ hiểu tiếng Việt, kèm cách xử lý; client giữ mã lỗi cuối để đính vào báo lỗi (FR-029); lỗi không lường trước ghi log kèm request id.

### 6.8 Logging & Monitoring

Log có cấu trúc; không ghi token, chữ ký, ảnh, IP đầy đủ (che octet cuối); log lỗi gửi Telegram, lỗi S3; `api/health` cho Coolify; kênh cảnh báo khi lỗi: [Chưa xác nhận — có thể gửi Telegram cho Admin].

### 6.9 Testing Standards

- **Test strategy:** unit test cho `engine/` (BR-007 → BR-016, mỗi ví dụ số của BRD Phần 3 là một test); integration test cho action + database (transaction, unique, EXCLUDE, tranh chấp hai request song song cho chấm vào, đổi quà); thử thủ công Passkey trên ≥ 1 iPhone + ≥ 1 Android tại văn phòng (NFR-007).
- **Acceptance tests:** mỗi AC của FR P0 có ít nhất một test tự động khi kiểm được bằng code, tên test chứa ID AC (`it("AC-049 dư 11 phút được 2 điểm")`); AC cần thiết bị thật (AC-005, AC-009, AC-016, AC-073, AC-076) ghi kết quả thử thủ công ở `TRACEABILITY.md`.
- **CI checks:** typecheck, lint, test, build.
- **Definition of Done:** đạt các AC của task; CI pass; review responsive ở 375px và desktop; có loading, empty, error state; đã test với từng role; không có secret trong code, log, giao diện; `BACKLOG.md`, `TRACEABILITY.md` đã cập nhật.

### 6.10 Dependency Management Rules

Thêm dependency phải có lý do và ghi ADR-001; chỉ bản stable; `pnpm audit` trước khi phát hành; Telegram gọi bằng `fetch`, không thêm thư viện bot.

---

## 7. DESIGN TRACEABILITY — MA TRẬN TRUY VẾT THIẾT KẾ

### 7.1 Functional Traceability

| Use Case | Function | Business Rule | API | Database | Permission | Screen | Acceptance Criteria |
|---|---|---|---|---|---|---|---|
| UC-001 | FR-001 | BR-032 | API-001 | `users` | — (Public → phiên) | SCR-001 | AC-001, AC-002 |
| UC-001 | FR-002 | BR-001, BR-032 | API-002, API-003, API-004 | `users`, `user_roles`, `audit_logs` | PER-014 | SCR-018 | AC-003, AC-004 |
| UC-001 | FR-003 | — | — (manifest) | — | — | SCR-002 | AC-005, AC-006 |
| UC-009 | FR-004 | BR-017 | API-005 | `audit_logs` | PER-016 | SCR-020 | AC-007, AC-008 |
| UC-002 | FR-005 | BR-004 | API-006, API-007 | `devices`, `webauthn_challenges` | PER-002 | SCR-004 | AC-009, AC-010 |
| UC-002 | FR-006 | BR-001, BR-002 | API-008 → API-011 | `devices`, `audit_logs` | PER-003 | SCR-011 | AC-011, AC-012, AC-013 |
| UC-002 | FR-007 | BR-018 | API-012, API-013 | `device_exceptions` | PER-004 | SCR-011 | AC-014, AC-015 |
| UC-003 | FR-008 | BR-003 → BR-006 | API-015, API-016, API-017 | `attendance_events`, `webauthn_challenges` | PER-001 | SCR-002, SCR-003 | AC-016 → AC-019 |
| UC-004 | FR-009 | BR-006, BR-007 | API-015, API-016 | `attendance_events` | PER-001 | SCR-002, SCR-003 | AC-020, AC-021, AC-022 |
| UC-003, UC-004, UC-008 | FR-010 | BR-005 | API-015, API-018 → API-020 | `office_networks` | PER-001, PER-015 | SCR-002, SCR-019 | AC-023 → AC-026 |
| UC-005 | FR-011 | BR-007, BR-008, BR-031 | — (engine, dùng trong API-016, API-041, API-042) | `attendance_events`, `calendar_days`, đơn | — | SCR-002, SCR-007, SCR-015 | AC-027 → AC-035, AC-143 → AC-145 |
| UC-010 | FR-052 | BR-038, BR-034, BR-036 | API-029, API-032, API-033 | `offday_work_requests` | PER-005, PER-006 | SCR-008, SCR-012 | AC-148 |
| UC-013 | FR-053 | BR-006, BR-001, BR-036 | API-067 | `attendance_events`, `audit_logs` | PER-023 | SCR-016 | AC-149 |
| UC-001 | FR-054 | BR-039 | API-068, API-070, API-072, API-001 | `users` (`password_hash`, `token_version`, `failed_login_count`, `locked_until`), `audit_logs` | — (Public → access token) | SCR-001 | AC-152, AC-153, AC-161, AC-162 |
| UC-001, UC-023 | FR-055 | BR-001, BR-039 | API-071, API-073, API-074, API-075 | `users` | PER-025, PER-026 | SCR-018, SCR-024, SCR-009 | — |
| UC-001 | FR-056 | BR-001 | API-003, API-076, API-077 | `roles`, `permissions`, `role_permissions`, `user_roles` | PER-014, PER-027 | SCR-018, SCR-030 | AC-156 → AC-159 |
| UC-023 | FR-057 | BR-034, BR-035 | API-057, API-058, API-061, API-063, API-069, API-078, API-079 | `employee_assignments`, `companies`, `departments`, `positions`, `work_locations` | PER-022 | SCR-024, SCR-025, SCR-027 | AC-160 |
| UC-008 | FR-020 (sửa 18/11) | BR-016 | API-037 | `reward_rule_sets` | PER-024 | SCR-029 | AC-154, AC-155, AC-157 |
| UC-008 | FR-012 | BR-009 | API-021, API-022 | `calendar_days` | PER-015 | SCR-019 | AC-036, AC-037, AC-038 |
| UC-003, UC-004, UC-008 | FR-013 | — | API-016, API-038, API-039 | `greetings` | PER-001, PER-015 | SCR-003, SCR-019 | AC-039, AC-040, AC-041 |
| UC-003 | FR-014 | BR-010, BR-011, BR-016 | API-016 | `reward_boxes`, `point_transactions` | PER-001 | SCR-003 | AC-042 → AC-047 |
| UC-004 | FR-015 | BR-012 | API-016 | `point_transactions` | PER-001 | SCR-003 | AC-048 → AC-053 |
| UC-005, UC-007 | FR-016 | BR-013, BR-014 | API-016, API-017, API-036 | `point_transactions` | PER-012 | SCR-002, SCR-006 | AC-054 → AC-060 |
| UC-005, UC-007 | FR-017 | BR-015 | API-017, API-036 | — (tính khi đọc) | PER-012 | SCR-006 | AC-061, AC-062 |
| UC-006 | FR-018 | BR-015 | — (`ensureMonthClosed`) | `month_closings`, `monthly_tiers`, `point_transactions` | — | SCR-006 | AC-063 → AC-066 |
| UC-007 | FR-019 | BR-017, BR-032 | API-036, API-040 | `point_transactions` | PER-012, PER-013 | SCR-006, SCR-016 | AC-067, AC-068 |
| UC-007 | FR-051 | BR-037, BR-015 | API-065, API-066 | `monthly_tiers`, `users.honor_hidden`, `attendance_events` | Đã đăng nhập (xem), Owner (ẩn tên) | SCR-026 | AC-135 → AC-138 |
| UC-008 | FR-020 | BR-016 | API-037 | `reward_rule_sets` | PER-015 | SCR-019 (chỉ đọc) | AC-069 → AC-072 |
| UC-002 | FR-021 | BR-019 | API-007, API-016 | `devices` | PER-002 | SCR-004 | AC-073, AC-074, AC-075 |
| UC-003 | FR-022 | BR-020 | API-016 | `selfies` | PER-001 | SCR-002 | AC-076, AC-077, AC-078 |
| UC-013 | FR-023 | BR-020, BR-032 | API-023, API-024 | `selfies` | PER-009 | SCR-016 | AC-079, AC-080 |
| UC-002 | FR-024 | BR-021 | API-014 | `policy_versions`, `policy_acceptances` | PER-001, PER-015 | SCR-005 | AC-081, AC-082 |
| UC-010 | FR-025 | BR-022 | API-029, API-035 | `correction_requests` | PER-005 | SCR-008 | AC-083, AC-084, AC-085 |
| UC-010, UC-015, UC-016 | FR-026 | BR-001, BR-027, BR-034 | API-032, API-033, API-034 | đơn (4 bảng), `attendance_events`, `audit_logs` | PER-005, PER-006 | SCR-008, SCR-012 | AC-086 → AC-089, AC-127 |
| ~~UC-011~~ | ~~FR-027~~ — **Bỏ 16/11/2026** | ~~BR-023~~ | — | — | — | — | ~~AC-090 → AC-093~~ (thay bằng AC-130 ở UC-010) |
| UC-012 | FR-028 | BR-024 | API-026 | `incidents`, `incident_users`, `attendance_events` | PER-008 | SCR-014 | AC-094, AC-095 |
| UC-012 | FR-029 | — | API-027, API-028 | `error_reports` | PER-020 | SCR-009, SCR-014 | AC-096 |
| UC-014 | FR-030 | BR-028 | API-044, API-045, API-046 | `telegram_link_codes`, `telegram_links` | PER-021 | SCR-009 | AC-097, AC-098, AC-099 |
| UC-014 | FR-031 | BR-028 | API-045 (callback), gọi sau API-016 | `telegram_links`, `attendance_events`, `error_reports` | PER-021 | — (Telegram) | AC-100 → AC-103 |
| UC-014 | FR-032 | BR-028 | — (sau commit) | `telegram_links` | PER-021 | — (Telegram) | AC-104 |
| UC-015 | FR-033 | BR-025 | API-030, API-035 | `leave_requests` | PER-005 | SCR-008 | AC-105, AC-106, AC-107 |
| UC-016 | FR-034 | BR-026 | API-031, API-035 | `business_trip_requests` | PER-005 | SCR-008 | AC-108 |
| UC-017 | FR-035 | BR-008 | API-041 | — (tính khi đọc) | PER-010 | SCR-007 | AC-109 |
| UC-017 | FR-036 | BR-008, BR-032 | API-042 | — (tính khi đọc) | PER-011 | SCR-015 | AC-110, AC-111 |
| UC-017 | FR-037 | BR-008 | API-043 | — | PER-011 | SCR-015 | AC-112 |
| UC-014 | FR-038 | BR-028 | — (sau commit) | `telegram_links`, `user_roles` | PER-021 | — (Telegram) | AC-113 |
| UC-018 | FR-039 | BR-029 | API-047, API-048, API-051 | `solace_items` | PER-017, PER-018 | SCR-010, SCR-021, SCR-022 | AC-114 |
| UC-018 | FR-040 | BR-029 | API-049, API-050 | `redemptions`, `point_transactions` | PER-018 | SCR-010, SCR-022 | AC-115 → AC-119 |
| UC-018 | FR-041 | BR-030 | API-052, API-053 | `monthly_budgets` | PER-019, PER-015 | SCR-017, SCR-019 | AC-120 |
| UC-023 | FR-048 | BR-034, BR-035, BR-001 | API-057 → API-064, API-033, API-034 | `users`, `companies`, `departments`, `positions`, `audit_logs` | PER-022, PER-006 | SCR-024, SCR-025, SCR-012 | AC-127, AC-131, AC-132, AC-134 |
| UC-017 | FR-035 → FR-037 | BR-036 | API-041 → API-043 | — (tính khi đọc) | PER-010, PER-011 | SCR-007, SCR-015 | AC-133 |

### 7.2 BRD Coverage

| BRD | Items | Design section | Note |
|---|---|---|---|
| 1.1–1.4 | Giới thiệu, bối cảnh, mục tiêu, stakeholder | §1.1, §2.1 (cột BO) | |
| 1.5 | Phạm vi, ngoài phạm vi, phase sau, lộ trình | §1.1, §2.1 Boundaries; `BACKLOG.md` | |
| 1.6–1.9 | AS-IS, Pain points, TO-BE, Gap | — | Nghiệp vụ; G-03 phần mạng do IT (C-05), phần nội quy do HR (FR-024) |
| 2.1.1, 2.3.5 | Tác nhân, phân quyền | §2.2, §3 | |
| 2.1.2 | Hệ thống bên ngoài | §2.8 | |
| 2.1.3 | Thành phần | §1.2, §2.1 | |
| 2.2 | UC-001 → UC-024 | §2.3, §2.4 | UC-019 → UC-024 sau hạn: `BACKLOG.md` §4 |
| 2.3.1 | FR-001 → FR-050 | §2.3, §7.1 | FR-042 → FR-050 sau hạn |
| 2.3.2, 2.3.6 | Trạng thái, xử lý dữ liệu | §2.5, §4.7, §4.9 | |
| 2.3.3, 2.3.4 | Input/Output, thông báo | §2.3, §2.6 (domain events), §4.3 | |
| Phần 3 | BR-001 → BR-032 | §2.7, §4.7, §4.8 | |
| NFR-001 | Performance | §4.5, §1.2 (tính khi đọc có giới hạn), §6.9 thử tải | |
| NFR-002 | Security | §3, §2.7 BR-005, ADR-010 | |
| NFR-003 | Availability | §1.4, FR-028 | |
| NFR-004 | Scalability | §1.2, §4.5 | |
| NFR-005 | Reliability | §4.8 (idempotency, transaction), §4.9 | |
| NFR-006 | Usability | `STYLE_DESIGN.md` | |
| NFR-007 | Compatibility | §1.3, §6.9, `STYLE_DESIGN.md` §9.1 | |
| NFR-008 | Privacy | §3.5, §4.7 delete policy, BR-020 | |
| 4.2 | Ba quyết định nền tảng | ADR-002, ADR-003, ADR-004 | |
| 4.3 | Dữ liệu cũ, sao lưu, lưu trữ | §4.9 | |
| Phần 5 | AC-001 → AC-129 | §7.1, `TRACEABILITY.md` | AC-121 → AC-129 sau hạn |
| 6.1–6.4 | Giả định, ràng buộc, phụ thuộc, rủi ro | §9.2, §8 | |
| 6.5–6.6 | Khả thi, ước lượng | `BACKLOG.md` (size) | |
| 7.3 | Câu hỏi mở | §9.2, `BACKLOG.md` §9 | |

---

## 8. DESIGN DECISIONS — QUYẾT ĐỊNH THIẾT KẾ

| ID | Decision | Category | Status | Needs approval by |
|---|---|---|---|---|
| ADR-001 | Dependency list | Technology | Proposed | Technical Supporter |
| ADR-002 | Lưu dữ liệu bằng PostgreSQL | Database | Accepted | — |
| ADR-003 | Fado SSO + Passkey gắn thiết bị ký mỗi lần chấm | Architecture | Accepted | — |
| ADR-004 | Selfie trên storage nội bộ, xoá sau 60 ngày | Architecture | Accepted | — |
| ADR-005 | Telegram chỉ là kênh thông báo, gửi sau commit, không hàng đợi | Architecture | Accepted | — |
| ADR-006 | Phân phase theo ngày và đường cắt | Trade-off | Accepted | — |
| ADR-007 | Tính trạng thái ngày, chuỗi, hạng, số dư khi đọc | Database | Accepted | — |
| ADR-008 | Sổ cái điểm chỉ thêm, khoá theo người dùng | Database | Accepted | — |
| ADR-009 | Quy tắc điểm lưu `jsonb` có phiên bản + giới hạn cứng trong code | Database | Accepted | — |
| ADR-010 | Lấy IP thật từ proxy Coolify theo số hop tin cậy | Architecture | Accepted | — |
| ADR-011 | Khóa thiết bị bổ sung bằng WebCrypto | Architecture | Accepted | — |
| ADR-012 | Tác vụ theo lịch: chỉ cron xoá selfie, còn lại tính lười | Architecture | Accepted | — |
| ADR-013 | Một bảng sự kiện chấm, sửa bằng sự kiện mới + `voided_at` | Database | Accepted | — |
| ADR-014 | `audit_logs`, `point_transactions` chỉ thêm, giữ bằng trigger | Database | Accepted | — |
| ADR-015 | Quản lý trực tiếp suy ra từ `users.manager_id`; chức vụ là bảng riêng, không cấp quyền | Database, Security | Accepted (PO 16/11/2026) | — |
| ADR-016 | Miễn chấm công: HR bật cho từng người; gán vai trò BOD tự bật (sửa lần 2 — 18/11/2026) | Database | Accepted | — |
| ADR-017 | Quyền cố định theo vai trò trong `lib/permissions.ts` (phương án A) | Security | **Superseded** bởi ADR-019 (18/11/2026) | — |
| ADR-018 | Đăng nhập email + mật khẩu cho Phase demo, access token JWT 12 giờ không refresh token; Fado SSO ở Phase chính thức | Security | Accepted (PO 18/11/2026) | — |
| ADR-019 | RBAC user → role → permission lưu bảng; Admin chỉnh quyền của vai trò | Security, Database | Accepted (PO 18/11/2026) | — |
| ADR-020 | Nhân viên nhiều công ty / nhiều vị trí qua `employee_assignments`; công ty mẹ / con | Database | Accepted (PO 18/11/2026) | — |

### 8.1 Architecture Decisions

#### ADR-003 — Fado SSO + Passkey gắn thiết bị
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BRD 4.2; REQ-04, REQ-05 (người yêu cầu chốt Passkey ngay Phase 1).
- **Decision:** đăng nhập bằng Fado SSO; mỗi lần chấm ký challenge bằng Passkey của thiết bị đã duyệt; RP ID `attendance.fadoai.com` cố định (C-03).
- **Rationale:** lớp chống gian lận mạnh nhất web làm được; sinh trắc không rời máy.
- **Rejected alternatives:** chỉ SSO + dấu vân tay trình duyệt (dễ giả); Passkey thay SSO (mất định danh công ty).
- **Consequences:** đổi tên miền làm mất mọi Passkey; Passkey đồng bộ được bù bằng ADR-011.

#### ADR-004 — Selfie trên storage nội bộ
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BRD 4.2, BR-020, NFR-008.
- **Decision:** RustFS (S3) bucket riêng, private; HR xem bằng presigned URL 5 phút; xoá sau 60 ngày.
- **Rejected alternatives:** lưu ảnh trong PostgreSQL (phình database); dịch vụ ngoài (dữ liệu cá nhân ra ngoài).
- **Consequences:** cần cron (ADR-012).

#### ADR-005 — Telegram chỉ là kênh thông báo
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BRD C-08, BR-028, PROPOSAL §1.7.
- **Decision:** bot gửi tin một chiều sau commit, timeout 3 s, lỗi chỉ log; webhook nhận `/start`, `/stop`, callback; **không** có bảng hàng đợi gửi lại.
- **Rationale:** kịp hạn; tin thông báo không phải dữ liệu nghiệp vụ.
- **Rejected alternatives:** chấm công qua bot / Mini App (không có IP văn phòng, không Passkey); bảng outbox + worker (thêm thành phần, để sau nếu mất tin nhiều).
- **Consequences:** tin có thể mất khi Telegram lỗi (chấp nhận, A-50).

#### ADR-010 — Lấy IP thật từ proxy Coolify
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BR-005, R-02, AC-025.
- **Decision:** chỉ đọc `X-Forwarded-For` từ phải sang theo `TRUSTED_PROXY_HOPS` (số proxy của Coolify/Traefik), bỏ mọi phần do client tự thêm; kiểm bằng API-020 từ Wi-Fi văn phòng ngay Phase 0.
- **Rejected alternatives:** lấy phần tử đầu `X-Forwarded-For` (client giả được); `X-Real-IP` không kiểm (tuỳ cấu hình proxy).
- **Consequences:** đổi hạ tầng proxy phải cập nhật `TRUSTED_PROXY_HOPS` và chạy lại AC-025.

#### ADR-011 — Khóa thiết bị bổ sung bằng WebCrypto
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** REQ-35 phương án A; PROPOSAL §1.8 L-03.
- **Decision:** ECDSA P-256 `extractable: false` tạo bằng WebCrypto, lưu IndexedDB; ký cùng challenge; bật bắt buộc bằng cờ `REQUIRE_DEVICE_KEY` từ Phase 2.
- **Rejected alternatives:** đọc loại trình duyệt (dễ giả); bắt Passkey không đồng bộ (không làm được trên web).
- **Consequences:** iPhone bắt buộc cài app lên màn hình chính (R-06); xoá dữ liệu trình duyệt → đăng ký lại.

#### ADR-012 — Tác vụ theo lịch
- **Status:** Accepted · **Date:** 2026-11-12
- **Decision:** chỉ một cron (Coolify scheduled task) xoá selfie; "Thiếu chấm ra", hết hạn ngoại lệ, phiếu hết hạn, chốt tháng đều xác định khi đọc / ở request đầu tiên.
- **Rejected alternatives:** job chạy mỗi phút cho nhiều việc (thêm thành phần dễ hỏng, T-06).
- **Consequences:** chốt tháng xảy ra ở request đầu tiên của tháng mới (đúng 01/12 nếu có người dùng app).

### 8.2 Technology Decisions

#### ADR-001 — Dependency list
- **Status:** Proposed · **Date:** 2026-11-12
- **Context:** kiểm soát dependency để dễ bảo trì, an toàn.
- **Decision:**

| Package | Version | Purpose | Rationale |
|---|---|---|---|
| next, react, react-dom | 16.4.6 · 19.3.0 · 19.3.0 | Framework | Chuẩn công ty |
| prisma, @prisma/client | 7.10.1 (+ @prisma/adapter-pg 7.10.1) | ORM | Chuẩn công ty |
| zod | 4.6.7 | Validation | Chuẩn công ty |
| @simplewebauthn/server, @simplewebauthn/browser | server 14.0.3, browser 14.0.0 (cài ở M1-01) | Passkey | Thư viện có sẵn, giảm rủi ro R-01 |
| @aws-sdk/client-s3, @aws-sdk/s3-request-presigner | Cài khi làm task dùng nó (bản stable mới nhất) | Selfie | S3-compatible |
| exceljs | Cài khi làm task dùng nó (bản stable mới nhất) | Xuất Excel 2 sheet | FR-037 |
| date-fns, @date-fns/tz | Cài khi làm task dùng nó (bản stable mới nhất) | Giờ Việt Nam | BR-031 |
| qrcode | Cài khi làm task dùng nó (bản stable mới nhất) | Mã QR phiếu đổi quà | FR-040 (Phase 4) |
| Thư viện quét QR ở quầy | [Chưa xác nhận — chọn khi làm Phase 4] | Quét phiếu | FR-040 |
| jose · @t3-oss/env-nextjs · server-only · dotenv | 6.2.17 · 0.13.11 · 0.0.1 · latest | Phiên SSO (JWT), kiểm tra biến môi trường, chặn import server | Chuẩn init-project |
| tsx · vitest · typescript | 4.23.15 · 5.1.0 · 5.9.3 | Seed, test, kiểu | Chuẩn init-project |
| sonner, lucide-react, shadcn/ui | sonner 2.0.8 · lucide-react 1.72.0 · shadcn 4.23.0 | UI | Chuẩn công ty |

- **Will not add:** thư viện bot Telegram (dùng `fetch`); thư viện nén ảnh (dùng canvas); moment.js; thư viện UI thứ hai.
- **Consequences:** `init-project` điền phiên bản thật.

### 8.3 Database Decisions

#### ADR-002 — Lưu dữ liệu bằng PostgreSQL
- **Status:** Accepted · **Date:** 2026-11-12 · **Context:** BRD 4.2 · **Decision:** PostgreSQL, Prisma; dev Neon (đổi từ Supabase ngày 18/11/2026), prod Coolify · **Rejected alternatives:** không có (chuẩn công ty). **Cập nhật 18/11/2026:** database dev chuyển từ Supabase (Mumbai) sang Neon (Singapore) — gần Việt Nam hơn, PostgreSQL thuần. Không đổi schema, Prisma hay code truy vấn; app dùng pooled connection (`DATABASE_URL`, `sslmode=verify-full&channel_binding=require`), Prisma CLI dùng direct connection (`DIRECT_URL`, `prisma.config.ts`). Dữ liệu dev cũ trên Supabase không chuyển — database mới chạy `prisma migrate deploy` + `pnpm db:seed`.

#### ADR-007 — Tính khi đọc thay vì lưu giá trị suy ra
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BR-013 chuỗi và BR-015 hạng phải "tính lại từ dữ liệu ngày công" khi đơn được duyệt muộn; số dư = tổng sổ cái.
- **Decision:** không lưu trạng thái ngày, chuỗi, hạng tạm tính, số dư; tính bằng `engine/` từ dữ liệu gốc. Ngoại lệ: `monthly_tiers` là snapshot lúc chốt (A-51).
- **Rationale:** một nguồn sự thật, không phải đối soát; khối lượng nhỏ (≤ 150 người × ~260 ngày/năm).
- **Rejected alternatives:** bảng `day_summaries` / `point_balances` (phải cập nhật trong mọi transaction, dễ lệch).
- **Consequences:** bảng công tháng tính ~3.100 ngày mỗi lần mở — đo khi UAT; nếu vượt NFR-001 thì thêm read model có ADR mới.

#### ADR-008 — Sổ cái điểm chỉ thêm, khoá theo người dùng
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BR-010 → BR-017, BR-029: trần tháng, trần tổng, số dư khả dụng là kiểm-rồi-ghi.
- **Decision:** mọi thay đổi điểm là một dòng `point_transactions`; mọi thao tác ghi điểm hoặc tạo phiếu khoá `users` của người đó `FOR UPDATE`; Jackpot toàn công ty dùng khoá advisory theo tháng.
- **Rejected alternatives:** `SERIALIZABLE` cho mọi thao tác (phải xử lý thử lại nhiều chỗ); cột số dư (ADR-007).
- **Consequences:** thao tác điểm của cùng một người chạy tuần tự (chấp nhận).

#### ADR-009 — Quy tắc điểm lưu `jsonb` có phiên bản
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BR-016, REQ-24: cấu hình nhiều phần (bảng xác suất, bậc, mốc), đọc nguyên khối, có ngày hiệu lực.
- **Decision:** `reward_rule_sets.config jsonb` validate bằng zod + `HARD_LIMITS` khi lưu; mỗi lần đổi là một phiên bản mới, không sửa phiên bản cũ; `reward_boxes.rule_set_id` ghi phiên bản đã dùng.
- **Rationale:** không lọc hay ràng buộc theo phần tử bên trong; kịp hạn.
- **Rejected alternatives:** chuẩn hoá thành 5–6 bảng (tốn công, không có lợi ích truy vấn).
- **Consequences:** ngoại lệ 1NF có chủ đích; kiểm tra toàn vẹn ở code (test cho `HARD_LIMITS`).

#### ADR-013 — Một bảng sự kiện chấm
- **Status:** Accepted · **Date:** 2026-11-12
- **Decision:** mọi nguồn (tự chấm, ngoại lệ, bù công, sự cố — chấm hộ bỏ 16/11/2026) là dòng `attendance_events` với `source`; sửa sai bằng sự kiện mới + `voided_at` trên sự kiện cũ, không UPDATE giờ.
- **Rejected alternatives:** bảng riêng cho từng nguồn (engine phải gộp nhiều nguồn).
- **Consequences:** lịch sử đầy đủ cho HR (SCR-016).

#### ADR-014 — Bảng chỉ thêm giữ bằng trigger
- **Status:** Accepted · **Date:** 2026-11-12
- **Decision:** trigger `BEFORE UPDATE OR DELETE` trên `audit_logs`, `point_transactions` báo lỗi.
- **Rejected alternatives:** chỉ dựa vào code không có action sửa (không chặn script, lỗi code).
- **Consequences:** sửa dữ liệu sai phải bằng giao dịch điều chỉnh.

#### ADR-015 — Quản lý trực tiếp suy ra từ tuyến báo cáo; chức vụ tách khỏi vai trò
- **Status:** Accepted (PO yêu cầu 16/11/2026: "giữ role và position khác nhau", làm gọn) · **Date:** 2026-11-16
- **Context:** đơn chuyển từ HR sang quản lý của nhân viên duyệt; công ty chưa có danh sách chức vụ; HR gán quản lý khi onboarding; BOD không chấm công.
- **Decision:** (1) `users.manager_id` (tự tham chiếu, một quản lý trực tiếp) là nguồn duy nhất cho người duyệt đơn; vai trò `MANAGER` không lưu mà suy ra trong `getCurrentUser()` khi có người báo cáo — gán / gỡ quản lý có hiệu lực ngay, không cần Admin. (2) Chức vụ là bảng `positions` HR tự quản lý (seed 5 chức vụ), chỉ để hiển thị / lọc, không bao giờ dùng để kiểm quyền. (3) "Không chấm công" giữ ở `users.attendance_exempt` (theo người, HR đặt cạnh chức vụ), không suy từ chức vụ.
- **Rejected alternatives:** thêm `MANAGER` vào `user_roles` (Admin phải gán hai nơi, dễ lệch với tuyến báo cáo); quyền duyệt theo chức vụ (đổi chức danh vô tình đổi quyền, trộn vai trò với chức vụ); cờ miễn chấm theo chức vụ (lưu trùng hoặc truy vấn phức tạp ở 8 nơi đang lọc `attendance_exempt`); phòng ban + nhiều cấp duyệt (tốn công, không kịp hạn).
- **Consequences:** CHECK không tự quản lý + trigger chặn vòng; người chưa có quản lý vẫn gửi đơn nhưng không ai duyệt tới khi HR gán (SCR-024 lọc "Chưa có người duyệt đơn", số đếm trên menu). Đổi quản lý khi đơn đang chờ → đơn sang quản lý mới. Mỗi request đọc thêm một `COUNT` người báo cáo.

#### ADR-016 — "Miễn chấm công" do HR bật cho từng người (sửa 18/11/2026)
- **Sửa lần 2 (18/11/2026, PO: "những đối tượng được miễn chấm công: như BOD, và một vài nhân viên sẽ được HR đánh dấu"):** gán vai trò BOD → trigger `user_roles_bod_exempt` bật `attendance_exempt` (gỡ BOD không tự tắt — HR quyết); HR vẫn bật cho người khác ở SCR-024. Một cột duy nhất, các truy vấn lọc `attendance_exempt = false` giữ nguyên.
- **Status:** Accepted · **Date:** 2026-11-16, sửa 2026-11-18 (PO: "Người được miễn chấm: sẽ được HR phân loại miễn chấm, và cũng đồng thời không tính điểm")
- **Decision:** `users.attendance_exempt` do HR bật / tắt ở SCR-024 (API-058), không còn đi theo vai trò BOD — bỏ trigger `user_roles_sync_bod` (migration `attendance_rules_v3`, giữ nguyên giá trị đang có). Người miễn chấm: không nút chấm (API-015 `FORBIDDEN`), không tab Thành tích, không cộng điểm (`award()` bỏ qua, `adjustPoints` chặn số dương), không có trong bảng công / hạng / vinh danh (8 truy vấn lọc theo cột), được trống manager; vẫn dùng chức năng theo vai trò.
- **Rejected alternatives:** giữ trigger theo BOD + thêm cờ tay (hai nguồn dễ lệch); suy ra từ vị trí (chức danh không cấp quyền).
- **Consequences:** gán / gỡ vai trò BOD không còn đổi chấm công — HR phải bật riêng. Bản 16/11: trigger theo vai trò BOD.

#### ADR-017 — Quyền cố định theo vai trò (phương án A) — Superseded bởi ADR-019
- **Status:** Accepted · **Date:** 2026-11-16
- **Decision:** `lib/permissions.ts` liệt kê quyền → các vai trò có quyền đó; server kiểm `requirePermission()` / `can()`; menu khu quản lý nhóm theo việc (Quản lý, Nhân sự, Báo cáo, Solace, Hệ thống) và hiện theo quyền.
- **Rejected alternatives:** bảng `roles` + `role_permissions` do Admin tự cấu hình (phương án B — linh hoạt nhưng thêm 1–2 ngày, dễ cấu hình sai trước hạn 18/11; để sau hạn).
- **Consequences:** thêm vai trò / đổi bộ quyền phải sửa code (một file) và deploy.


#### ADR-018 — Đăng nhập email + mật khẩu (Phase demo), access token 12 giờ không refresh token
- **Status:** Accepted · **Date:** 2026-11-18 (PO: "đăng nhập SSO chuyển sang phase sau, cho sử dụng form email password tạm cho việc demo… access token live 12 tiếng, không cần refresh token")
- **Context:** chưa có client Fado SSO cho `attendance.fadoai.com` (O-05) nhưng cần demo cho 16 người dùng thử; sau demo chỉ dùng SSO.
- **Decision:** (1) bật / tắt bằng `AUTH_PASSWORD_LOGIN`, `AUTH_SSO_LOGIN`; demo: form email + mật khẩu (scrypt, BR-039 khoá tạm 15 phút sau 5 lần sai, câu lỗi không lộ email), nút SSO hiện thông báo "mở ở bản chính thức". (2) Một loại token duy nhất: JWT HS256 12 giờ (`sub`, `ver`, `amr`, `iss`, `aud`, `typ`), cookie httpOnly cho trình duyệt / PWA, Bearer cho API (`/api/auth/token`, `/api/auth/me`). Không refresh token — hết 12 giờ đăng nhập lại (khớp một ngày làm việc). (3) Thu hồi bằng `users.token_version` (đổi / đặt lại mật khẩu, khoá) + `disabled_at`, kiểm mỗi request trong `getCurrentUser()`. (4) Quyền không đưa vào token.
- **Rejected alternatives:** phiên lưu bảng `sessions` (thêm bảng, thêm truy vấn — `token_version` đủ cho thu hồi theo người); refresh token (PO không cần; tăng bề mặt tấn công); thư viện auth (NextAuth/Auth.js — nặng, trùng với BFF SSO đã có); bcrypt / argon2 (thêm dependency native — scrypt có sẵn trong Node).
- **Consequences:** khi dùng chính thức đặt `AUTH_PASSWORD_LOGIN=0`, `AUTH_SSO_LOGIN=1`, điền `OIDC_*`; người dùng cùng email được gắn `sso_subject` ở lần SSO đầu (A-60). Không có "quên mật khẩu" tự phục vụ — Admin đặt lại. Mất `SESSION_SECRET` = mọi token hết hiệu lực.

#### ADR-019 — RBAC user → role → permission lưu bảng (phương án B)
- **Status:** Accepted · **Date:** 2026-11-18 (PO: "phân quyền user - role - permission rbac"; Admin quản lý người dùng và vai trò) · thay ADR-017
- **Decision:** bảng `roles` (mã, tên, `is_system`, `implicit`), `permissions` (danh mục = `lib/permissions.ts`, migration nạp), `role_permissions`, `user_roles(user_id, role_id)`. EMPLOYEE và MANAGER là vai trò ngầm định (lưu để chỉnh quyền, không gán tay — trigger). `getCurrentUser()` đọc vai trò + quyền mỗi request (một truy vấn kèm quan hệ, vai trò ngầm định cache theo request). Code chỉ kiểm quyền (`requirePermission`), không kiểm tên vai trò (trừ `hasRole` cho trường hợp đặc biệt). Admin sửa quyền ở SCR-030; vai trò ADMIN luôn giữ `roles.manage` + `user_roles.manage`.
- **Rejected alternatives:** giữ ADR-017 (đổi quyền phải sửa code — PO muốn Admin quản lý vai trò); quyền đưa vào token (đổi vai trò không có hiệu lực tới khi token hết hạn).
- **Consequences:** thêm quyền mới = thêm vào `PERMISSIONS` + migration `INSERT INTO permissions` (test đối chiếu); Admin có thể cấu hình sai (gỡ quyền HR) — mọi thay đổi ghi nhật ký `role.update`.

#### ADR-020 — Nhân viên nhiều công ty / nhiều vị trí (`employee_assignments`)
- **Status:** Accepted · **Date:** 2026-11-18 (PO: "mô hình có nhiều công ty, một nhân viên có thể thuộc nhiều công ty với nhiều vị trí" — mô hình COMPANIES / EMPLOYEES / EMPLOYEE_ASSIGNMENTS / DEPARTMENTS / POSITIONS)
- **Decision:** `users` đóng vai EMPLOYEES (một người một tài khoản, mã NV); `employee_assignments` = (công ty, phòng ban / bộ phận, vị trí, quản lý trực tiếp, nơi làm việc, loại hình, ngày vào làm, `is_primary`); `companies.parent_id` (Fado Group → Micafi, Woka, Proship); `departments.parent_id` = bộ phận (cùng công ty — FK ghép); `positions` dùng chung. Đúng một phân công chính (unique một phần) cho hiển thị, bảng công, vinh danh, Excel. Quản lý của **bất kỳ** phân công nào duyệt được đơn (BR-034 sửa); vai trò MANAGER suy ra khi là quản lý ở ít nhất một phân công. Chống vòng quản lý qua mọi phân công (server + trigger đệ quy).
- **Rejected alternatives:** tách bảng `employees` khỏi `users` (mọi bảng nghiệp vụ đang khoá theo `user_id` — đổi toàn bộ FK, không có lợi khi một người một tài khoản); giữ cột trên `users` + bảng phụ (hai nguồn, lệch dữ liệu); chỉ quản lý của phân công chính được duyệt (người làm hai công ty phải nhờ HR đổi phân công chính).
- **Consequences:** bảng công / vinh danh lấy đơn vị từ phân công chính; lọc công ty / phòng ban xét mọi phân công (phòng ban gồm cả bộ phận con). Chấm công, điểm vẫn theo người (không tách theo công ty).

### 8.4 API Decisions

Không áp dụng — theo chuẩn §5 (Server Actions + Route Handlers cho webhook, file, cron).

### 8.5 Business & Technical Trade-offs

#### ADR-006 — Phân phase theo ngày và đường cắt
- **Status:** Accepted · **Date:** 2026-11-12
- **Context:** BRD 1.5, C-02, R-03.
- **Decision:** Phase 0 → 5 theo ngày; Passkey làm đầu tiên; cắt theo thứ tự: đổi quà (Phase 4) → Telegram → selfie; không cắt Phase 0–1, khóa thiết bị, bù công, sự cố, Excel (chấm hộ bỏ khỏi phạm vi 16/11/2026).
- **Consequences:** xem `BACKLOG.md` §1–3.

---

## 9. CHANGE & PROJECT TRACKING — QUẢN LÝ THAY ĐỔI

### 9.1 Change Log

| Version | Date | Description | Author |
|---|---|---|---|
| 1.0 | 2026-11-12 | Sinh từ BRD v1.0 bằng design-docs | design-docs |
| 1.0 | 2026-11-12 | init-project: điền phiên bản thật §1.3, ADR-001, cấu trúc §1.5. Ghi chú: `cacheComponents` của Next 16 **không bật** (mọi trang đều động theo phiên đăng nhập); `DATABASE_URL` dev cần `uselibpqcompat=true&sslmode=require` (chứng chỉ Supabase pooler); vai trò cấp qua `ADMIN_EMAILS` / `HR_EMAILS` / `SOLACE_EMAILS`; đăng nhập thử theo vai trò `/api/auth/dev-login` chỉ khi `DEV_LOGIN=1` và không phải production | init-project |
| 1.0 | 2026-11-12 | **Approved** — Technical Supporter Nguyễn Minh Thuận duyệt; ADR-005, ADR-007 → ADR-010, ADR-012 → ADR-014 chuyển Accepted; ADR-001 giữ Proposed tới khi init-project điền phiên bản | Nguyễn Minh Thuận |
| 1.0 | 2026-11-12 | M1-01: bảng `devices`, `webauthn_challenges` (migration `devices_webauthn`: unique một phần ACTIVE/PENDING, CHECK `sign_count >= 0`, rời PENDING phải có `reviewed_at`, `reviewed_by_id <> user_id` — BR-001); options đăng ký thêm `authenticatorAttachment: platform`; hạn challenge tính bằng giờ database (`now() + 60 s`); biến `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` | M1-01 |
| 1.0 | 2026-11-12 | M1-02, M1-03 (+ phần database của M0-07): bảng `device_exceptions` (CHECK ≤ 14 ngày, lý do, không tự bật, EXCLUDE chồng thời gian — cần `btree_gist`), `audit_logs` + trigger chỉ thêm (ADR-014, `RAISE EXCEPTION` mã mặc định để câu lỗi tới ứng dụng); `lib/audit.ts` `writeAudit()`. Ngoại lệ thiết bị hiệu lực **từ lúc bật đến 00:00 (giờ VN) của ngày thứ `days`** — bật 13/11, 14 ngày → hết hạn 27/11 (khớp ví dụ BR-018); bật lại khi đang có ngoại lệ = thu hồi cái cũ + bật cái mới (gia hạn, A-43). Thu hồi thiết bị: lý do không bắt buộc; từ chối: bắt buộc | M1-02, M1-03 |
| 1.0 | 2026-11-12 | M3: bảng `calendar_days` (migration `calendar_days`: CHECK làm bù chỉ T7/CN, nghỉ bù chỉ T2–T6) + **seed lễ 2026–2027 ngay trong migration** (`ON CONFLICT DO NOTHING`, để Production có sẵn mà không cần chạy seed) theo lịch cho doanh nghiệp làm T2–T6 — [Giả định] Quốc khánh 2026 chọn 01/09, Ngày Văn hóa Việt Nam 24/11/2026 là ngày nghỉ (Q-26), Admin sửa ở SCR-019; `engine/workday.ts`, `engine/compute-day.ts` (`computeDay`). Quy ước của `computeDay`: vào ≤ 09:00 so theo phút (bỏ giây); trạng thái **Đủ công** (ký hiệu X) cho ngày ≥ 480 phút, vào ≤ 09:00 nhưng qua bù công / chấm hộ (người có máy) / sự cố — không tính Đúng giờ cho chuỗi; **Lễ / nghỉ bù = L, 1 công** (A.13) kể cả khi có chấm; T7/CN không làm bù = "Ngày nghỉ", 0 công, không ký hiệu (AC-038); [Giả định] Thiếu công < 240 phút, Thiếu chấm ra, Cần HR kiểm tra dùng ký hiệu **V** (0 công — A.13 chưa có ký hiệu riêng; trạng thái hiện bằng chữ ở màn hình và sheet Chi tiết); hôm nay chưa vào = "Chưa chấm", đã vào chưa ra = "Đang làm". Nhật ký `calendar_day.*` không có `target_id` (cột uuid) — ngày nằm trong before/after. `lib/db.ts` (dev): client Prisma cũ trong `globalThis` bị thay khi `prisma generate` tạo lớp mới | M3-01, M3-02 |
| 1.0 | 2026-11-12 | M4 (Epic 4 tiêu chí vui): migration `reward_rules_ledger` (`reward_rule_sets` + seed v1 = `DEFAULT_RULES` theo PROPOSAL Phụ lục A, `point_transactions` + CHECK + unique một phần STREAK/TIER + trigger chỉ thêm; `reward_rule_sets` cũng chỉ thêm), `greetings` (+ seed 11 câu), `reward_boxes` (thêm cột **`points`** = điểm giữ lại sau trần hộp tháng, `points_drawn` = số quay được). Bảng xác suất lưu trọng số theo 0,01% (tổng 10.000). Jackpot: đếm người trước, chỉ khi quay ra Jackpot mới khoá advisory `jackpot:YYYY-MM` và đếm công ty; không được thì quay lại trong bảng bỏ Jackpot (cùng phân phối với chia lại xác suất). Trần tổng 1.500 (`ledger.award`): tháng của giao dịch = tháng `work_date` / `period_month`; **[Giả định]** điều chỉnh tay (ADJUSTMENT) không tính và không bị cắt trần, trừ tay không làm số dư âm, mỗi lần ≤ 1.500. Mốc chuỗi chốt ở mỗi lần chấm ra (`settleDay` — dùng lại cho duyệt đơn M7); chuỗi đếm từ `min(first_seen_on, ngày chấm đầu)`, duyệt ngược tối đa 400 ngày. Lời chúc chọn theo id lần chấm (bấm lặp ra cùng câu); câu không có `{chuoi}` / `{diem}` / `{gio_lam}` thì tự thêm số liệu. API-037 chạy qua `pnpm rules:save` (không có UI trong hạn). SCR-016 tối thiểu (chi tiết ngày, ví, điều chỉnh điểm) để có chỗ cho API-040; SCR-015 liệt kê người để mở SCR-016 | M4-01 → M4-06 |
| 1.0 | 2026-11-12 | M0-07, M2: API-005 lọc "người" = người làm **hoặc** người bị tác động (AC-007 lọc theo C); bảng `office_networks` (cột `cidr` qua SQL vì Prisma không hỗ trợ kiểu cidr), `attendance_events` (`work_date` generated theo giờ VN, khai `@default(dbgenerated)` trong schema); API-015 trả `allowCredentials` gồm cả Passkey đã thu hồi / chờ duyệt để báo đúng lý do (AC-012); có ngoại lệ thiết bị mà vẫn có máy Đang dùng thì chấm bằng Passkey; API-015/016 thêm `FORBIDDEN` khi `attendance_exempt`; `lib/time.ts`, `engine/work-minutes.ts` (BR-007) — `computeDay` đầy đủ ở M3-02 | M0-07, M2 |

| 1.0 | 2026-11-14 | **M12 (PO góp ý sau dùng thử 14/11):** BR-006 mỗi ngày một lần ra (unique một phần `attendance_events_one_out_per_day`, dữ liệu cũ giữ lần ra cuối); BR-007 / BR-008 tách khung chấm (07:30–20:00, chấm ngoài khung → `OUTSIDE_CHECK_WINDOW`) khỏi giờ làm theo quy định (08:30–17:30 — đúng giờ ≤ giờ vào), vào sau hạn vào muộn (10:15 = nửa buổi sáng) tối đa ½ công; bảng `work_schedules` + API-055 / API-056 + SCR-023 cho HR (PER-011); CHECK giờ đơn bù công chỉ còn "đúng ngày công", khung giờ kiểm ở server theo `work_schedules`; BR-009 Thứ 7 từ 14/11/2026; FR-022 selfie cả lần ra (camera `getUserMedia` trong app, dự phòng chọn ảnh); SCR-005 tab Quy tắc chấm công sinh từ `work_schedules` | AI agent |
| 1.0 | 2026-11-14 | **M10 đổi quà Solace:** `solace_items` (seed Phụ lục B), `redemptions` thêm `item_name` (snapshot), `short_code` (6 số, unique một phần khi HELD), `closed_at`, `idempotency_key`, trạng thái `CANCELLED` (nhân viên tự huỷ) [Giả định]; CHECK Đã giao ⇔ có người xác nhận, `confirmed_by_id <> user_id`; `point_transactions.redemption_id` UNIQUE + CHECK nguồn REDEMPTION ⇔ có phiếu; `monthly_budgets` CHECK ngày 1; `openBox` không quay khi tháng vượt ngân sách và `on_exceed = PAUSE_BOX`; form ngân sách đặt ở SCR-017 (Admin) | AI agent |
| 1.1 | 2026-11-16 | **Bỏ HR chấm hộ** (BRD v1.1, PROPOSAL v1.1): gỡ FR-027 / UC-011 / BR-023, SCR-013 `/hr/proxy`, API-025 `proxyCheck`, PER-007, action cờ "Không có máy phù hợp"; migration `remove_proxy_check` bỏ giá trị `PROXY` của `event_source` (dừng nếu còn dữ liệu PROXY), CHECK lý do chấm hộ và cột `users.no_suitable_device`. `computeDay` chỉ coi PASSKEY / DEVICE_EXCEPTION là tự chấm; bỏ hậu tố CH, `proxyCount`, cột "Số lần chấm hộ" (SCR-015, Excel). Quên / hỏng máy → đơn bù công (AC-130) | Nguyễn Minh Thuận (PO) |
| 1.2 | 2026-11-16 | **Quản lý trực tiếp duyệt đơn, HR onboarding (BRD v1.2, M13):** `positions` + `users.position_id`, `users.manager_id` (CHECK, trigger chặn vòng, migration `employees_positions_managers`); `MANAGER` suy ra (ADR-015); API-033/034 lọc Team, `requireRole(MANAGER)`; SCR-012 chuyển `/hr/requests` → `/team/requests` (nhóm menu "Quản lý"); SCR-024 `/hr/employees` + API-057 → API-060, PER-022; API-004 thay bằng API-058; SCR-021 `/admin/solace` → `/hr/solace`, PER-017 → HR | Nguyễn Minh Thuận (PO) |
| 1.3 | 2026-11-16 | **Vai trò, onboarding, chốt công (BRD v1.3):** vai trò `BOD` mới, `SOLACE_STAFF` → `SOLACE_MANAGER` (migration `roles_bod_solace_manager`), trigger BOD → `attendance_exempt` (`bod_attendance_exempt`, ADR-016); `lib/permissions.ts` + `requirePermission()` thay `requireRole()` ở mọi trang / action (ADR-017), menu nhóm theo việc; `companies`, `departments`, `users.company_id/department_id/onboarded_at/onboarded_by_id` (migration `companies_departments_onboarding`, BR-035); SCR-024 làm lại thành form onboarding, SCR-025 Tổ chức, API-061 → API-064; SCR-021 `/hr/solace` → `/solace/catalog`; kỳ công 28 → 27 + khoá kỳ đã chốt (BR-036) cho API-041 → API-043, đơn, sự cố | Nguyễn Minh Thuận (PO) |
| 1.3 | 2026-11-16 | **Đơn đã duyệt thì không chấm (BRD v1.4):** `computeDay` — TRIP và WFH cả ngày ghi giờ làm theo quy định (`workStart`–`workEnd`, 480 phút, bỏ qua lần chấm), trạng thái mới `WFH`, `WFH_HALF` (buổi WFH 0,5 công + buổi văn phòng); `startCheck` / `submitCheck` báo `REQUEST_DAY` khi có công tác / WFH / nghỉ phép cả ngày đã duyệt; bỏ ngoại lệ mạng cho buổi WFH (mọi lần chấm phải ở Wi-Fi văn phòng); chuỗi giữ, hạng loại trừ WFH / WFH½; SCR-012 gom quy tắc vào ngăn "Quy tắc duyệt" | Nguyễn Minh Thuận (PO) |
| 1.4 | 2026-11-17 | **Vinh danh tháng không xếp hạng (BRD v1.5, M5-03):** FR-051 · SCR-026 `/rewards/honors` · API-065, API-066 · cột `users.honor_hidden` (migration `honor_hidden`) · BR-037. Không thêm bảng: tháng này tính khi đọc, tháng trước đọc `monthly_tiers` | Nguyễn Minh Thuận (PO) |
| 1.4 | 2026-11-17 | **Phân trang bắt buộc** (§6.6): `lib/pagination.ts`, `components/pagination.tsx`; `pageMyRequests` / `pagePendingRequests` / `pageReviewedRequests` (gộp 4 bảng), `listIncidents` / `listErrorReports` / `deliveredToday` nhận `page`, `timesheet({ page })`; bỏ cắt cứng `take` 200 / 500 ở danh sách người dùng / nhân viên. SCR-026 đổi sang màu chủ đạo, bỏ token `--honor` | Nguyễn Minh Thuận (PO) |
| 1.6 | 2026-11-18 | **Quy tắc chấm công v3 (BRD v1.7, M14, hiệu lực 19/11/2026):** `computeDay` theo buổi (`sessionsOf`, `EARLY_LEAVE`, `lateMinutes` / `earlyMinutes`, ngày cũ `legacyTail`); khung chấm 05:00–23:59 + "Ngoài thời gian làm việc"; bỏ hạn vào muộn ở SCR-023; bảng `offday_work_requests` + trạng thái `OFFDAY_SHIFT` / `OFFDAY_OT` (BR-038); API-067 gỡ lần chấm (PER-023, Admin thêm `timesheet.view`); ❄️ đóng băng chuỗi (`FREEZE_FROM`, mark `freeze`); ADR-016 sửa — miễn chấm công HR bật, bỏ trigger BOD. Migration `attendance_rules_v3` | Nguyễn Minh Thuận (PO) |
| 1.5 | 2026-11-17 | **Quy tắc điểm v2 (BRD 1.6) — giảm độ khó chuyên cần, chuỗi cộng từng ngày:** `RewardConfig` thêm `streakStartDays`, `streakDailyPoints`, `tierNoAbsence` (có giá trị mặc định = cách tính v1 để phiên bản cũ trong DB vẫn đọc đúng); `RULES_V1` (seed cũ) và `DEFAULT_RULES` = v2; migration `reward_rules_v2` thêm phiên bản hiệu lực 18/11/2026 (append-only). `engine/streak.ts`: `bonusPoints`, `streakStarted`, `milestonePoints` = điểm mỗi ngày + thưởng mốc, `computeStreak` nhận quy tắc theo ngày (`ruleTimeline` ở `rules.ts`). `engine/tier.ts`: điều kiện vắng theo cờ, ngày ·SC loại khỏi ngày phải đi làm. `tierView`, `getHonorBoard`, `isHonored`, SCR-028 đọc quy tắc ngày cuối tháng. Giới hạn cứng thêm `streakDailyPoints ≤ 20`, chu kỳ chuỗi tính cả điểm mỗi ngày, ngưỡng hạng giảm dần |
| 1.7 | 2026-11-18 | **Database dev chuyển Supabase → Neon** (§1.3, §1.4, ADR-002): `DATABASE_URL` = pooled connection, biến mới `DIRECT_URL` (direct connection) cho Prisma CLI — `prisma.config.ts` dùng `DIRECT_URL` rồi mới tới `DATABASE_URL`, khai báo ở `lib/env.ts` và `.env.example`. Production giữ PostgreSQL trên Coolify | Technical Supporter |
| 1.8 | 2026-11-18 | **Phase demo M15 (BRD v1.8):** ADR-018 đăng nhập email + mật khẩu, access token JWT 12 giờ (cookie + Bearer, `token_version`), API-068, API-070 → API-072; ADR-019 RBAC lưu bảng (`roles`, `permissions`, `role_permissions`, `user_roles.role_id`), PER-024 → PER-029, PER-015 tách, Admin chỉ Wi-Fi / người dùng / vai trò, SCR-030; ADR-020 `employee_assignments`, `work_locations`, cây công ty / phòng ban, API-069, API-078, API-079; ADR-016 sửa lần 2 (trigger `user_roles_bod_exempt`); ADR-017 Superseded; quy tắc điểm v3 + `BOX_BAND` (HR, SCR-029); migration `auth_rbac_org_assignments`, `reward_rules_v3_box_band`; seed demo `prisma/seed.ts`. | Claude (AI) |

### 9.2 Open Issues & Pending Decisions

| ID | Description | Affects | Owner | Status |
|---|---|---|---|---|
| Q-17 | IP văn phòng (IPv4/IPv6), IP đi ra của VPN | §2.7 BR-005, seed `office_networks` | IT | Open — chặn dùng thử 13/11 |
| Q-22 | Người duyệt thay cho Admin kiêm HR duy nhất | BR-001, PER-003, PER-006 | Người yêu cầu | Open — chặn duyệt thiết bị của chính người yêu cầu |
| Q-24 | Mọi tài khoản SSO là nhân viên chấm công? | FR-001, `attendance_exempt` | Người yêu cầu | Open (đang dùng A-44) |
| Q-25 | Mã nhân viên lấy từ đâu | `users.employee_code`, FR-037 | Người yêu cầu, Supporter | Open |
| Q-06 | Loại phép, số ngày phép năm | `LeaveType` (A-55), FR-049 | HR | Open |
| Q-19 | Server truy cập được api.telegram.org | MOD-06 | IT, Supporter | Open |
| ADR-001 | Proposed — chờ init-project điền phiên bản thật (các ADR khác đã Accepted 2026-11-12) | §1.3, §8.2 | init-project | Open |
| A-54 | PER-015 gồm nội quy và ngân sách cho Admin | §3.3 | Người yêu cầu | **Closed 18/11** — PER-015 tách: nội quy, lịch, lời chúc, ngân sách, điểm → HR (PER-024, PER-029); Wi-Fi → Admin (PER-028) |
| A-55 | `LeaveType` tạm: ANNUAL, SICK, UNPAID, OTHER | §4.3 `leave_requests` | HR | Open |
| A-56 | Giới hạn tần suất API chấm 10 lần/phút/người | §3.5 | Supporter | Open |
| A-57 | Object selfie mồ côi được cron dọn; challenge, mã liên kết xoá sau 7 ngày | §2.8, §4.9 | Supporter | Open |
| TBL-30 | 26 bảng sau M9 / M7 / M12 (`work_schedules`) — dưới ngưỡng tách `DATABASE_DESIGN.md` (30); xem lại khi thêm bảng sau hạn | §4 | Supporter | Open |
| GEN-01 | Generated column `work_date` theo múi giờ có được PostgreSQL chấp nhận không | §4.6 | init-project | Open |

---

## 10. REFERENCES — TÀI LIỆU THAM CHIẾU

- `PROJECT_CHARTER.md` v1.0, `BRD.md` v1.0, `PROPOSAL.md` v1.0 (Phụ lục A, B; §1.7, §1.8), `TRACEABILITY.md`
- `STYLE_DESIGN.md`, `BACKLOG.md`
- FDVC-D05 Auth & Data, FDVC-T09 Folder Structure; WebAuthn Level 3; Telegram Bot API
