---
project: "Fado Attendance (Ứng dụng chấm công vui vẻ)"
doc: GUIDE
version: "1.0"
owner: "Nguyễn Minh Thuận (Product Owner)"
created: "2026-11-12"
updated: "2026-11-18"
language: "vi"
template: "FDVC-T02 v1.3 — Thuan, 2026-11-11"
---

# READING GUIDE

## 1. Session Reading Order (AI agent)

1. `docs/AGENT.md`: agent rules.
2. `docs/BACKLOG.md` §1–2: hiện trạng, các item Blocked by Owner.
3. `docs/TRACEABILITY.md` mục 4: coverage — use case, AC nào chưa đạt.
4. `docs/SYSTEM_DESIGN.md`: §1 kiến trúc, §2 thiết kế theo module, §7 ma trận truy vết, §8 index các ADR. Đọc phần khác khi task cần (bảng §2).
5. `docs/STYLE_DESIGN.md`: quy ước giao diện — **bắt buộc đọc trước mọi thay đổi UI**.
6. `docs/BRD.md`: chỉ đọc mục của use case đang làm (UC 2.2, FR 2.3, BR Phần 3, AC Phần 5), tra theo ID.

`PROPOSAL.md`, `PROJECT_CHARTER.md` và các mục còn lại của `BRD.md` là tài liệu đã thống nhất, chỉ đọc khi cần nguồn gốc của yêu cầu (thêm hoặc đổi yêu cầu, phân vân về phạm vi). Dự án tách file thiết kế: đọc thêm file tách khi task chạm phần đó (§4).

## 2. Reading by Task Type

| Task type | Đọc thêm |
|---|---|
| New feature | BRD mục của UC, FR, BR, AC; `SYSTEM_DESIGN.md` §2.3–2.7 (thẻ FR, luồng, trạng thái, invariant), §7.1 (API, bảng, quyền, màn hình); `STYLE_DESIGN.md` §2, 6; task trong `BACKLOG.md` |
| Bug fix | Phần liên quan trong `SYSTEM_DESIGN.md`; ADR liên quan ở §8; Session Log trong `BACKLOG.md` |
| UI change | `STYLE_DESIGN.md` (toàn bộ) |
| Data model | `SYSTEM_DESIGN.md` §2.5–2.6, §4; ADR ở §8.3 |
| Authorization | `SYSTEM_DESIGN.md` §3 (RBAC lưu bảng — ADR-019; token 12 giờ — ADR-018); BRD 2.3.5 |
| API, integration | `SYSTEM_DESIGN.md` §2.8, §5 |
| Testing, release | `SYSTEM_DESIGN.md` §1.4, §6.9; `BACKLOG.md` §2; `TRACEABILITY.md` |
| Thêm hoặc đổi yêu cầu | `TRACEABILITY.md` (tác động); `PROPOSAL.md` §3.3 (cách xử lý theo loại thay đổi); mục BRD liên quan |

## 3. For the Product Owner

| When | Read |
|---|---|
| Đầu mỗi session | `BACKLOG.md` §1 Resume Here và §2 Blocked by Owner |
| Duyệt giao diện | `STYLE_DESIGN.md` §1–3 (phong cách, danh sách màn hình, màu chủ đạo) |
| AI xin quyết định | `SYSTEM_DESIGN.md` §8: các ADR Proposed; §9.2 Open Issues |
| Trước khi release | `SYSTEM_DESIGN.md` §6.9 Definition of Done, `BACKLOG.md`, `TRACEABILITY.md` mục 4 |

## 4. Document Register

| File | Purpose | Status | Version | Approver |
|---|---|---|---|---|
| `PROPOSAL.md` | Đề xuất: yêu cầu, phương án, khả thi, cách hợp tác | Verified | 1.0 | Nguyễn Minh Thuận (Technical Supporter) |
| `PROJECT_CHARTER.md` | Tôn chỉ dự án | Approved | 1.0 | BOD (ủy quyền Nguyễn Minh Thuận) |
| `BRD.md` | Business requirements (baseline, sửa theo thay đổi PO có ghi lịch sử) | Baseline | 1.8 | Nguyễn Minh Thuận (Product Owner, Technical Supporter) |
| `TRACEABILITY.md` | Ma trận truy vết sống | Active | — | — |
| `SYSTEM_DESIGN.md` | System design specification: kiến trúc, nghiệp vụ, bảo mật, database, API, quy chuẩn, ADR | Approved (2026-11-12), cập nhật 18/11 | 1.8 | Nguyễn Minh Thuận (Technical Supporter) |
| `STYLE_DESIGN.md` | UI/UX & style design | Approved — màu đã chốt | 1.1 | Nguyễn Minh Thuận (Product Owner) |
| `BACKLOG.md` | Backlog & progress tracking | Active | — | — |

## 5. Conventions

- Labels: `[Giả định]` là assumption chưa xác nhận; `[Chưa xác nhận]` là thông tin còn thiếu.
- Requirement identifiers (giữ nguyên từ BRD, chuẩn FDVC-S04): `BO-xx` business objective, `UC-xxx` use case, `FR-xxx` feature, `BR-xxx` business rule, `NFR-xxx` non-functional requirement, `AC-xxx` acceptance criterion; BRD cũ dùng `UC-xx`, `F-xx`, `BR-xx`.
- Design identifiers: `MOD-xx` module, `API-xxx` endpoint / server action, `PER-xxx` permission, `SCR-xxx` screen, `ADR-xxx` decision.
- Tracking identifiers: `Mx-yy` task, `O-xx` blocked-by-owner item, `Q-xx` open question.
- Không ghi secret (password, key, token, connection string) vào bất kỳ file nào trong `docs/`.
