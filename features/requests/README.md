# MOD-03 Requests

Đơn nghỉ phép, làm việc tại nhà (WFH — BR-033, PO 14/11/2026), bù công, công tác và duyệt.

- Chức năng: FR-025, FR-026, FR-033, FR-034 — thiết kế ở `docs/SYSTEM_DESIGN.md` §2.3, việc ở `docs/BACKLOG.md`.
- Bố cục: `actions.ts` (server action), `requests.ts` (nghiệp vụ + truy vấn), `engine/requests.ts` (quy tắc thuần), `labels.ts`, `components/`.
- Module khác chỉ dùng phần export công khai của module này.
