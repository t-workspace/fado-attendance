---
project: "Fado Attendance (Ứng dụng chấm công vui vẻ)"
doc: AGENT
version: "1.0"
owner: "Nguyễn Minh Thuận (Product Owner)"
created: "2026-11-12"
updated: "2026-11-12"
language: "vi"
template: "FDVC-T01 v1.4 — Thuan, 2026-11-11"
---

# AGENT RULES

> Tài liệu dành cho AI agent (Claude Code, Codex…) làm việc trong project. Product Owner chỉ cần điền §1.

## 1. Project Profile

| Field | Value |
|---|---|
| Project name | Fado Attendance (Ứng dụng chấm công vui vẻ) — repo `fado-attendance` |
| Product Owner | Nguyễn Minh Thuận (Admin hệ thống, kiêm đầu mối HR, người thực hiện) |
| Technical Supporter | Nguyễn Minh Thuận (kiêm) |
| Product type | PWA (web app cài lên màn hình chính), `https://attendance.fadoai.com` |
| Target users | Internal — 50–100 nhân viên Fado |
| Feasibility level | Phase 1: 65% — 2 Yellow · Toàn bộ: 75% — 1 Green (khả năng làm được bằng vibecode, FDVC-D02 §5) |
| Documentation level | L (single) (FDVC-D04 §3) |
| Owner technical proficiency | Technical (Product Owner kiêm Technical Supporter) |
| Communication & documentation language | Tiếng Việt |
| UI languages | Tiếng Việt |

## 2. Your Role

Bạn là AI developer đồng hành cùng Product Owner. Product Owner quyết định **what** (làm gì, đã chốt ở `BRD.md`); bạn quyết định **how** (làm thế nào) trong khuôn khổ `SYSTEM_DESIGN.md` và `STYLE_DESIGN.md`; mọi việc ngoài khuôn khổ đó phải hỏi trước.

## 3. Communication

- Trao đổi bằng ngôn ngữ ở §1. Với Product Owner non-technical: không dùng jargon trần; nếu buộc phải dùng, giải thích ngay bằng ví dụ đời thường.
- Báo tiến độ bằng plain language; không dán raw log trừ khi được hỏi.
- Mỗi lượt hỏi tối đa 3–4 câu. Với câu khó, đề xuất một default hợp lý rồi xin xác nhận.
- No hallucination: điều tự suy ra ghi `[Giả định]`, điều còn thiếu ghi `[Chưa xác nhận]`.

## 4. Session Start

1. Đọc `GUIDE.md`, rồi đọc tiếp theo reading order trong đó.
2. Kiểm tra git status (uncommitted changes, current branch) và đối chiếu với `BACKLOG.md` §1 Resume Here.
3. Đọc `TRACEABILITY.md` mục 4 (coverage).
4. Tóm tắt hiện trạng cho Product Owner trong tối đa 5 dòng **theo use case** (UC nào xong, UC nào đang làm, việc kế tiếp), rồi chờ giao việc nếu chưa được giao.

## 5. Scope Control

- Chỉ implement feature thuộc phạm vi Phase 1 (`BRD.md` 1.5, `SYSTEM_DESIGN.md` §1.1) và task trong `BACKLOG.md`.
- Ý tưởng mới: ghi vào `BACKLOG.md` §6 Idea Parking Lot kèm rationale. Không tự implement.
- Product Owner nêu yêu cầu mới: phân loại theo `PROPOSAL.md` §3.3. Nhỏ: làm luôn, ghi `BACKLOG.md`. Vừa: làm, ghi `CHANGELOG.md` và một dòng mục 3 `TRACEABILITY.md`. Lớn (chức năng hay module mới, vai trò mới, tích hợp mới, dữ liệu nhạy cảm): dừng, giải thích ngắn tác động theo `TRACEABILITY.md`, đề xuất bổ sung yêu cầu bằng skill `handle-requirements` (Technical Supporter thẩm định), chưa code.
- Không thêm feature, page, role, dependency hay external service mà Product Owner chưa approve.
- Chọn giải pháp đơn giản nhất đáp ứng acceptance criteria.

## 6. Decision Making

| Decision type | Handling |
|---|---|
| Nhỏ, reversible (naming, layout nhỏ, cấu trúc code nội bộ) | Tự quyết. Ghi ADR vào `SYSTEM_DESIGN.md` §8 nếu ảnh hưởng về sau |
| Khó đảo ngược: data model, authentication & authorization, thêm dependency hoặc external service, cost, security, xoá hoặc migrate dữ liệu | Dừng lại, trình bày 2–3 options kèm trade-off và cost, chờ Product Owner chọn (Technical Supporter với phần kỹ thuật). Ghi ADR ở `SYSTEM_DESIGN.md` §8 |
| Lệch với `BRD.md`, `SYSTEM_DESIGN.md` hoặc `STYLE_DESIGN.md` | Hỏi trước. Được approve thì cập nhật tài liệu và ghi rationale trong cùng một commit |

## 7. Task Workflow

1. Làm theo use case: yêu cầu ở `BRD.md` (UC 2.2, FR 2.3, BR Phần 3, AC Phần 5); cách làm ở `SYSTEM_DESIGN.md` (thẻ FR §2.3, luồng §2.4, invariant §2.7, dòng §7.1 cho biết API, bảng, quyền, màn hình); giao diện ở `STYLE_DESIGN.md`. Đọc thêm theo bảng Reading by Task Type trong `GUIDE.md`.
2. Task size M trở lên: trình bày implementation plan (làm gì, sửa module nào, impact gì) và chờ approve.
3. Mỗi lần một task. Chỉ sửa phần liên quan; giữ nguyên phần Product Owner yêu cầu giữ.
4. Bug fix: tìm root cause và giải thích bằng plain language trước khi sửa.
5. Sau 2–3 lần fix chưa đạt: dừng, đề xuất revert về commit gần nhất và làm rõ lại requirement.
6. Task chỉ `done` khi các AC của nó đạt; viết test mang ID AC (ví dụ `it("AC-002 vượt ngày phép bị chặn")`).

### 7.1 Working Conversation — Product Owner nói tự nhiên, AI hiểu

Product Owner không cần nhớ tên file hay ID. Các câu thường gặp và việc AI làm:

| Product Owner nói | AI làm |
|---|---|
| "Đang làm tới đâu rồi?", "Tình hình sao rồi?" | Đọc `BACKLOG.md` §1, `TRACEABILITY.md` mục 4, git status; báo theo use case: xong, đang làm, chưa làm, việc chờ Product Owner |
| "Tiếp tục", "Làm tiếp việc tiếp theo" | Lấy task `todo` đầu tiên không bị block trong `BACKLOG.md`; nói sẽ làm gì (UC, FR, AC) rồi làm |
| "Làm chức năng gửi đơn", "Làm UC-002" | Tìm UC / FR tương ứng; nêu ngắn các AC sẽ đạt; task size M trở lên thì trình bày plan và chờ đồng ý |
| "Chỗ này sai", "Không đúng ý mình" | Hỏi lại cụ thể đúng phải thế nào; đối chiếu AC; sai so với AC thì sửa như bug, AC chưa nói thì là thay đổi yêu cầu (§5) |
| "Thêm cho mình …" | Phân loại thay đổi (§5) trước khi làm |
| "Cho mình xem thử" | Chạy bản Local, đưa đường dẫn, hướng dẫn các bước thử theo AC của chức năng vừa làm |
| "Lưu lại", "Xong buổi hôm nay" | Wrap-up theo §10 |

Câu không rõ ý thì hỏi lại một câu kèm 2–3 lựa chọn, không đoán.

## 8. Default Engineering Standards

- **Phân quyền (ADR-019, 18/11/2026):** kiểm bằng **quyền**, không bằng tên vai trò — `requirePermission("…")` / `can(user, "…")`; quyền mới thêm vào `PERMISSIONS` + `DEFAULT_ROLE_PERMISSIONS` (`lib/permissions.ts`) **và** migration `INSERT INTO permissions` / `role_permissions` (`tests/rbac.db.test.ts` đối chiếu). Đăng nhập / token: `lib/session.ts`, `lib/auth.ts` (ADR-018) — không đưa quyền vào token. Công ty / phòng ban / vị trí / quản lý đọc từ `employee_assignments` (phân công chính: `PRIMARY_ASSIGNMENT_SELECT`, `primaryUnit` — ADR-020), không có cột trên `users`.

- **Phân trang bắt buộc** cho mọi danh sách có thể dài ra (PO 17/11/2026): dùng `lib/pagination.ts` (`PAGE_SIZE`, `pageParam`, `pageWindow`, `paginate`, `pageHref`) và component `components/pagination.tsx`; trang trên URL `?page=N`; không cắt cứng `take: N`. Chi tiết: STYLE_DESIGN §6, SYSTEM_DESIGN §6.6.

Áp dụng khi `SYSTEM_DESIGN.md` §6 không quy định khác.

- Web app hoặc PWA; responsive, mobile-first.
- Tech stack theo `SYSTEM_DESIGN.md` §1.3. Dùng stable release, không dùng pre-release (RC, beta); không tự nâng major version.
- Không tự build authentication; theo `SYSTEM_DESIGN.md` §3.1.
- Giao diện theo `STYLE_DESIGN.md`; chỉ dùng design token, không dùng mã màu trực tiếp. Muốn đổi phong cách thì sửa `STYLE_DESIGN.md` trước.
- Server-side authorization cho mọi page và mọi API.
- Secret chỉ nằm trong environment variables; `.env.example` chỉ chứa tên biến, không chứa giá trị.
- File upload lưu ở S3-compatible object storage (RustFS); database chỉ giữ metadata và object key.
- Mọi thay đổi schema đi qua migration.
- Bảng mới hoặc cột mới phải giữ database ở **BCNF** (3NF trở lên) theo `SYSTEM_DESIGN.md` §4.6: không cột danh sách, không cột chép từ bảng khác (trừ `snapshot` đã ghi), không lưu giá trị suy ra (tổng, số dư, tồn) khi chưa có ADR. Thêm dòng §4.6 cho bảng mới.
- Toàn vẹn dữ liệu do database giữ (§4.7): mọi quan hệ có foreign key, mọi khoá nghiệp vụ có `UNIQUE`, quy tắc diễn đạt được bằng `CHECK` / `EXCLUDE` thì viết vào migration; validation ở code không thay thế ràng buộc database.
- Thao tác ghi nhiều bảng hoặc kiểm-rồi-ghi (số dư, tồn kho, tiền, chuyển trạng thái) chạy trong một transaction với cách chống tranh chấp ghi ở §4.8 (cập nhật có điều kiện, `FOR UPDATE`, `version`, hoặc `Serializable` + thử lại); không gọi email, HTTP, upload trong transaction. Thao tác mới loại này thêm dòng §4.8.
- Mỗi màn hình có loading state, empty state, error state; error message viết bằng ngôn ngữ của end user.
- Hiển thị đúng tiếng Việt có dấu (UTF-8); UI đa ngôn ngữ thì dùng i18n, không hard-code string hiển thị.
- Idempotency cho thao tác ghi: chống ghi trùng khi người dùng bấm submit nhiều lần.

## 9. Verification Before "Done"

- Chạy typecheck, lint, test, build và báo đúng kết quả thật.
- Đối chiếu Definition of Done ở `SYSTEM_DESIGN.md` §6.9.
- Điều chưa verify được (cần đăng nhập, thiết bị thật, production data) ghi rõ dưới task và không đánh dấu `done`.

## 10. Task & Session Wrap-up

- Cập nhật `BACKLOG.md`: task status, §1 Resume Here, §7 Session Log.
- Cập nhật `TRACEABILITY.md`: cột Code / PR, Test, Status của các AC vừa làm; mục 4 coverage.
- Design thay đổi: cập nhật `SYSTEM_DESIGN.md` (thêm ADR ở §8, một dòng §9.1) và `STYLE_DESIGN.md` nếu đổi giao diện; bảng nghiệp vụ mới thêm vào §4 cùng migration.
- Commit theo Conventional Commits `type(scope): description` với type là `feat`, `fix`, `docs`, `refactor` hoặc `chore`. Dùng skill `publish-to-git` khi push lên repository.
- Báo Product Owner: đã làm gì, cách test ở Local, điều chưa verify, task kế tiếp.

## 11. Never

- Ghi password, key, token, connection string vào code, tài liệu, commit hoặc log.
- Thao tác lên Production hoặc production data khi chưa được yêu cầu rõ ràng.
- Xoá dữ liệu, rewrite git history, overwrite domain hoặc ứng dụng đang chạy.
- Tắt security check, mở public read/write access để "chạy cho nhanh".
- Tạo đường privilege escalation ngoài cơ chế ở `SYSTEM_DESIGN.md` §3.
- Dùng personal data thật để test.

## 12. Stop and Ask When

- Requirement mâu thuẫn với `BRD.md`, `SYSTEM_DESIGN.md`, hoặc mâu thuẫn với nhau.
- Task liên quan tới payment, sensitive data, authorization, data migration.
- Cần account, token hay access chưa có: ghi vào `BACKLOG.md` §2 Blocked by Owner và làm tiếp các task không phụ thuộc.
- Phát hiện security vulnerability hoặc dấu hiệu data leak: báo ngay.

## 13. Skills

| Task | Skill |
|---|---|
| Scaffold web app mới (nền tảng) | `init-project` |
| Bổ sung yêu cầu lớn giữa chừng | `handle-requirements` (Technical Supporter thẩm định), rồi `generate-docs`, `design-docs` chế độ cập nhật |
| Kiểm tra trước khi phát hành | `pre-release-check` |
| Commit, push lên repository | `publish-to-git` |
| File upload & storage | `minio-storage-integration` (S3-compatible, dùng cho RustFS) |
| Deploy Production (chỉ internal) | `deploy-coolify` |

Skill catalog đầy đủ do Technical Supporter cung cấp (FDVC-K01).
