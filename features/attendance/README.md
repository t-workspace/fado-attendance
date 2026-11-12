# MOD-02 Attendance

Chấm vào/ra, IP văn phòng, lịch, engine tính công (hàm thuần trong engine/), selfie, chấm hộ, sự cố, báo lỗi.

- Chức năng: FR-008 → FR-012, FR-022, FR-023, FR-027 → FR-029 — thiết kế ở `docs/SYSTEM_DESIGN.md` §2.3, việc ở `docs/BACKLOG.md`.
- Bố cục: `actions.ts` (server action), `queries.ts`, `schema.ts` (zod), `engine/` (hàm thuần, không gọi Prisma, test theo AC), `components/`.
- Module khác chỉ dùng phần export công khai của module này.
