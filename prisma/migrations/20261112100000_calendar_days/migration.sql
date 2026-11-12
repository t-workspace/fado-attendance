-- CreateEnum
CREATE TYPE "calendar_day_kind" AS ENUM ('HOLIDAY', 'COMPENSATORY_OFF', 'MAKEUP_WORKDAY');

-- CreateTable
CREATE TABLE "calendar_days" (
    "date" DATE NOT NULL,
    "kind" "calendar_day_kind" NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "calendar_days_pkey" PRIMARY KEY ("date")
);

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

ALTER TABLE "calendar_days"
  -- BR-009: làm bù chỉ có nghĩa vào Thứ 7 / Chủ nhật; nghỉ bù chỉ có nghĩa vào Thứ 2 – Thứ 6
  ADD CONSTRAINT "calendar_days_makeup_weekend_check" CHECK ("kind" <> 'MAKEUP_WORKDAY' OR EXTRACT(ISODOW FROM "date") IN (6, 7)),
  ADD CONSTRAINT "calendar_days_off_weekday_check" CHECK ("kind" <> 'COMPENSATORY_OFF' OR EXTRACT(ISODOW FROM "date") BETWEEN 1 AND 5),
  ADD CONSTRAINT "calendar_days_name_check" CHECK (length(btrim("name")) BETWEEN 1 AND 100);

-- FR-012 — seed ngày lễ 2026–2027 cho doanh nghiệp làm T2–T6 (Bộ luật Lao động 2019 Điều 112; thông báo của Bộ Nội vụ).
-- [Giả định] Quốc khánh 2026 chọn ngày liền kề 01/09; Ngày Văn hóa Việt Nam 24/11/2026 là ngày nghỉ (đã chốt cho CBCCVC).
-- Admin sửa ở SCR-019 nếu lịch của công ty khác. Chạy lại không ghi đè (ON CONFLICT DO NOTHING).
INSERT INTO "calendar_days" ("date", "kind", "name", "updated_at") VALUES
  ('2026-01-01', 'HOLIDAY', 'Tết Dương lịch', now()),
  ('2026-02-16', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2026-02-17', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2026-02-18', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2026-02-19', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2026-02-20', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2026-04-26', 'HOLIDAY', 'Giỗ Tổ Hùng Vương', now()),
  ('2026-04-27', 'COMPENSATORY_OFF', 'Nghỉ bù Giỗ Tổ Hùng Vương', now()),
  ('2026-04-30', 'HOLIDAY', 'Ngày Giải phóng miền Nam', now()),
  ('2026-05-01', 'HOLIDAY', 'Ngày Quốc tế Lao động', now()),
  ('2026-09-01', 'HOLIDAY', 'Quốc khánh', now()),
  ('2026-09-02', 'HOLIDAY', 'Quốc khánh', now()),
  ('2026-11-24', 'HOLIDAY', 'Ngày Văn hóa Việt Nam', now()),
  ('2027-01-01', 'HOLIDAY', 'Tết Dương lịch', now()),
  ('2027-02-04', 'COMPENSATORY_OFF', 'Nghỉ bù Tết Nguyên đán', now()),
  ('2027-02-05', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2027-02-06', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2027-02-07', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2027-02-08', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2027-02-09', 'HOLIDAY', 'Tết Nguyên đán', now()),
  ('2027-02-10', 'COMPENSATORY_OFF', 'Nghỉ bù Tết Nguyên đán', now()),
  ('2027-04-16', 'HOLIDAY', 'Giỗ Tổ Hùng Vương', now()),
  ('2027-04-30', 'HOLIDAY', 'Ngày Giải phóng miền Nam', now()),
  ('2027-05-01', 'HOLIDAY', 'Ngày Quốc tế Lao động', now()),
  ('2027-05-03', 'COMPENSATORY_OFF', 'Nghỉ bù Ngày Quốc tế Lao động', now()),
  ('2027-09-02', 'HOLIDAY', 'Quốc khánh', now()),
  ('2027-09-03', 'HOLIDAY', 'Quốc khánh', now())
ON CONFLICT ("date") DO NOTHING;
