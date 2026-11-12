# MOD-06 Notifications

Liên kết Telegram, gửi tin sau commit, webhook.

- Chức năng: FR-030 → FR-032, FR-038 — thiết kế ở `docs/SYSTEM_DESIGN.md` §2.3, việc ở `docs/BACKLOG.md`.
- Bố cục: `actions.ts` (server action), `queries.ts`, `schema.ts` (zod), `components/`.
- Module khác chỉ dùng phần export công khai của module này.
