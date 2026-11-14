-- CreateTable
CREATE TABLE "work_schedules" (
    "id" UUID NOT NULL,
    "effective_from" DATE NOT NULL,
    "check_in_from" SMALLINT NOT NULL,
    "day_start" SMALLINT NOT NULL,
    "on_time_limit" SMALLINT NOT NULL,
    "late_limit" SMALLINT NOT NULL,
    "lunch_start" SMALLINT NOT NULL,
    "lunch_end" SMALLINT NOT NULL,
    "day_end" SMALLINT NOT NULL,
    "note" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "work_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "work_schedules_effective_from_key" ON "work_schedules"("effective_from");

-- CreateIndex
CREATE INDEX "work_schedules_created_by_id_idx" ON "work_schedules"("created_by_id");

-- AddForeignKey
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (CLAUDE.md: CHECK / unique một phần viết SQL trong migration) =====

-- M12-02 — giờ làm việc HR cấu hình: thứ tự mốc giờ, người vào sát hạn đúng giờ làm đủ 480 phút trước giờ chốt.
-- Cùng quy tắc với `workRulesError` trong features/attendance/engine/work-minutes.ts.
ALTER TABLE "work_schedules"
  ADD CONSTRAINT "work_schedules_range_check" CHECK (
    "check_in_from" >= 0 AND "day_end" <= 1439
  ),
  ADD CONSTRAINT "work_schedules_order_check" CHECK (
    "check_in_from" <= "day_start"
    AND "day_start" < "on_time_limit"
    AND "on_time_limit" < "late_limit"
    AND "late_limit" <= "lunch_start"
    AND "lunch_start" < "lunch_end"
    AND "lunch_end" < "day_end"
  ),
  ADD CONSTRAINT "work_schedules_full_day_check" CHECK (
    "on_time_limit" + 480 + ("lunch_end" - "lunch_start") <= "day_end"
  ),
  ADD CONSTRAINT "work_schedules_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500);

-- Bộ mặc định từ đầu (khớp DEFAULT_WORK_RULES): mở chấm 06:00, tính công 07:30, đúng giờ ≤ 09:00, hạn vào muộn 10:30
-- (nửa buổi sáng 09:00–12:00), nghỉ trưa 12:00–13:00, chốt công 20:00.
INSERT INTO "work_schedules" ("id", "effective_from", "check_in_from", "day_start", "on_time_limit", "late_limit", "lunch_start", "lunch_end", "day_end", "note", "updated_at")
VALUES (gen_random_uuid(), DATE '2026-01-01', 360, 450, 540, 630, 720, 780, 1200, 'Mặc định khi phát hành', now());

-- M12-01 — Thứ 7 là ngày làm việc từ 14/11/2026 (trước: 16/11). Cùng quy tắc với `SATURDAY_WORK_FROM`.
DELETE FROM "calendar_days" WHERE "kind" = 'MAKEUP_WORKDAY' AND EXTRACT(ISODOW FROM "date") = 6 AND "date" >= DATE '2026-11-14';
ALTER TABLE "calendar_days"
  DROP CONSTRAINT "calendar_days_makeup_weekend_check",
  DROP CONSTRAINT "calendar_days_off_weekday_check";
ALTER TABLE "calendar_days"
  ADD CONSTRAINT "calendar_days_makeup_weekend_check" CHECK (
    "kind" <> 'MAKEUP_WORKDAY'
    OR EXTRACT(ISODOW FROM "date") = 7
    OR (EXTRACT(ISODOW FROM "date") = 6 AND "date" < DATE '2026-11-14')
  ),
  ADD CONSTRAINT "calendar_days_off_weekday_check" CHECK (
    "kind" <> 'COMPENSATORY_OFF'
    OR EXTRACT(ISODOW FROM "date") BETWEEN 1 AND 5
    OR (EXTRACT(ISODOW FROM "date") = 6 AND "date" >= DATE '2026-11-14')
  );

-- M12-04 (BR-006 sửa 14/11) — mỗi ngày chỉ một lần ra còn hiệu lực. Dữ liệu cũ chấm ra nhiều lần: giữ lần cuối
-- (đúng lần `computeDay` đang dùng — công không đổi), đánh dấu thay thế các lần trước, người thay = chính người chấm.
UPDATE "attendance_events" e
SET "voided_at" = now(), "voided_by_id" = e."user_id"
FROM (
  SELECT "id", row_number() OVER (PARTITION BY "user_id", "work_date" ORDER BY "occurred_at" DESC, "id" DESC) AS rn
  FROM "attendance_events"
  WHERE "kind" = 'OUT' AND "voided_at" IS NULL
) d
WHERE e."id" = d."id" AND d.rn > 1;

CREATE UNIQUE INDEX "attendance_events_one_out_per_day" ON "attendance_events"("user_id", "work_date") WHERE "kind" = 'OUT' AND "voided_at" IS NULL;
