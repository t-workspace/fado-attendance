# MOD-04 Rewards

Lời chúc, hộp điểm, dư công, chuỗi, hạng, sổ cái điểm, quy tắc + giới hạn cứng (hàm thuần trong engine/).

- Chức năng: FR-013 → FR-020 — thiết kế ở `docs/SYSTEM_DESIGN.md` §2.3, việc ở `docs/BACKLOG.md`.
- Bố cục: `actions.ts` (server action), `queries.ts`, `schema.ts` (zod), `engine/` (hàm thuần, không gọi Prisma, test theo AC), `components/`.
- Module khác chỉ dùng phần export công khai của module này.
