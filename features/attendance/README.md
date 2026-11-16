# MOD-02 Attendance

Chấm vào/ra, IP văn phòng, lịch, engine tính công (hàm thuần trong engine/), selfie, sự cố, báo lỗi. (Chấm hộ FR-027 bỏ 16/11/2026 — không chấm được thì tạo đơn bù công.)

- Chức năng: FR-008 → FR-012, FR-022, FR-023, FR-028, FR-029 — thiết kế ở `docs/SYSTEM_DESIGN.md` §2.3, việc ở `docs/BACKLOG.md`.
- Bố cục: `actions.ts` (server action), `queries.ts`, `schema.ts` (zod), `engine/` (hàm thuần, không gọi Prisma, test theo AC), `components/`.
- Module khác chỉ dùng phần export công khai của module này.
