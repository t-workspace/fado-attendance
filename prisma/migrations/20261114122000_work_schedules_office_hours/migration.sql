-- M12-02 (PO 14/11): tách "khung chấm" (07:30–20:00 — chỉ chấm trong khung) khỏi "giờ làm theo quy định" (08:30–17:30,
-- nghỉ trưa 12:00–13:00). Đúng giờ = vào ≤ giờ vào; hạn vào muộn = nửa buổi sáng (10:15). Cùng quy tắc với
-- `workRulesError` / `DEFAULT_WORK_RULES` / `LEGACY_WORK_RULES` trong features/attendance/engine/work-minutes.ts.

ALTER TABLE "work_schedules"
  DROP CONSTRAINT "work_schedules_range_check",
  DROP CONSTRAINT "work_schedules_order_check",
  DROP CONSTRAINT "work_schedules_full_day_check";

ALTER TABLE "work_schedules" DROP COLUMN "check_in_from";
ALTER TABLE "work_schedules" RENAME COLUMN "day_start" TO "check_open";
ALTER TABLE "work_schedules" RENAME COLUMN "on_time_limit" TO "work_start";
ALTER TABLE "work_schedules" RENAME COLUMN "day_end" TO "check_close";
ALTER TABLE "work_schedules" ADD COLUMN "work_end" SMALLINT;

-- Bộ trước 14/11/2026 (giữ công các ngày cũ): đúng giờ ≤ 09:00, chưa có hạn vào muộn (= 12:00), giờ về 18:00
UPDATE "work_schedules" SET "check_open" = 450, "work_start" = 540, "late_limit" = 720, "work_end" = 1080, "check_close" = 1200,
  "note" = 'Trước 14/11/2026: đúng giờ ≤ 09:00'
WHERE "effective_from" = DATE '2026-01-01';
UPDATE "work_schedules" SET "work_end" = "work_start" + 480 + ("lunch_end" - "lunch_start") WHERE "work_end" IS NULL;
ALTER TABLE "work_schedules" ALTER COLUMN "work_end" SET NOT NULL;

ALTER TABLE "work_schedules"
  ADD CONSTRAINT "work_schedules_range_check" CHECK ("check_open" >= 0 AND "check_close" <= 1439),
  ADD CONSTRAINT "work_schedules_order_check" CHECK (
    "check_open" <= "work_start"
    AND "work_start" < "late_limit"
    AND "late_limit" <= "lunch_start"
    AND "lunch_start" < "lunch_end"
    AND "lunch_end" < "work_end"
    AND "work_end" <= "check_close"
  ),
  -- Giờ vào → giờ về trừ nghỉ trưa đúng 8 tiếng
  ADD CONSTRAINT "work_schedules_full_day_check" CHECK ("work_end" - "work_start" - ("lunch_end" - "lunch_start") = 480);

-- Bộ từ 14/11/2026 (PO): chấm 07:30–20:00, làm 08:30–17:30, nghỉ trưa 12:00–13:00, hạn vào muộn 10:15
INSERT INTO "work_schedules" ("id", "effective_from", "check_open", "work_start", "late_limit", "lunch_start", "lunch_end", "work_end", "check_close", "note", "updated_at")
VALUES (gen_random_uuid(), DATE '2026-11-14', 450, 510, 615, 720, 780, 1050, 1200, 'Giờ làm 08:30–17:30 (PO 14/11/2026)', now())
ON CONFLICT ("effective_from") DO NOTHING;
