-- M3-03 (FR-012, BR-009 sửa 14/11/2026): làm việc Thứ 2 – Thứ 7 từ 16/11/2026; trước đó Thứ 2 – Thứ 6.
-- Cùng quy tắc với `calendarKindError` / `SATURDAY_WORK_FROM` trong features/attendance/engine/workday.ts.

-- Ngày làm bù vào Thứ 7 từ 16/11/2026 không còn ý nghĩa (Thứ 7 đã là ngày làm việc)
DELETE FROM "calendar_days" WHERE "kind" = 'MAKEUP_WORKDAY' AND EXTRACT(ISODOW FROM "date") = 6 AND "date" >= DATE '2026-11-16';

-- Lễ 01/05/2027 rơi vào Thứ 7 — với lịch T2–T7 là ngày làm việc nên không nghỉ bù Thứ 2 03/05/2027 (chỉ xoá dòng seed)
DELETE FROM "calendar_days" WHERE "date" = DATE '2027-05-03' AND "kind" = 'COMPENSATORY_OFF' AND "name" = 'Nghỉ bù Ngày Quốc tế Lao động';

ALTER TABLE "calendar_days"
  DROP CONSTRAINT "calendar_days_makeup_weekend_check",
  DROP CONSTRAINT "calendar_days_off_weekday_check";

ALTER TABLE "calendar_days"
  -- Làm bù chỉ vào ngày nghỉ hằng tuần: Chủ nhật; Thứ 7 trước 16/11/2026
  ADD CONSTRAINT "calendar_days_makeup_weekend_check" CHECK (
    "kind" <> 'MAKEUP_WORKDAY'
    OR EXTRACT(ISODOW FROM "date") = 7
    OR (EXTRACT(ISODOW FROM "date") = 6 AND "date" < DATE '2026-11-16')
  ),
  -- Nghỉ bù chỉ vào ngày làm việc thường: Thứ 2 – Thứ 6; Thứ 7 từ 16/11/2026
  ADD CONSTRAINT "calendar_days_off_weekday_check" CHECK (
    "kind" <> 'COMPENSATORY_OFF'
    OR EXTRACT(ISODOW FROM "date") BETWEEN 1 AND 5
    OR (EXTRACT(ISODOW FROM "date") = 6 AND "date" >= DATE '2026-11-16')
  );
