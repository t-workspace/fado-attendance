-- FR-051 / BR-037 (M5-03) — Vinh danh tháng (SCR-026): người dùng tự ẩn tên mình khỏi trang vinh danh. Mặc định hiện.
ALTER TABLE "users" ADD COLUMN "honor_hidden" BOOLEAN NOT NULL DEFAULT false;
