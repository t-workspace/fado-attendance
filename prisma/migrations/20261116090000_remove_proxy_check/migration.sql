-- Bỏ chức năng HR chấm hộ (PO chốt 16/11/2026 — FR-027, BR-023, UC-011, SCR-013, API-025).
-- Nhân viên tự chấm trên máy của mình; quên / không chấm được thì tạo đơn bù công (FR-025, BR-022).
-- Bỏ luôn nguồn PROXY của `attendance_events` và cờ `users.no_suitable_device` (chỉ dùng cho chấm hộ).

-- Dừng nếu còn dữ liệu chấm hộ — HR quyết cách xử lý (đổi thành bù công / vô hiệu) trước khi chạy lại.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "attendance_events" WHERE "source"::text = 'PROXY') THEN
    RAISE EXCEPTION 'Còn lần chấm nguồn PROXY (chấm hộ) — xử lý dữ liệu trước khi bỏ chấm hộ';
  END IF;
END $$;

-- CHECK cũ so sánh với hằng của enum — gỡ trước khi đổi kiểu, tạo lại sau
ALTER TABLE "attendance_events" DROP CONSTRAINT "attendance_events_proxy_reason_check";
ALTER TABLE "attendance_events" DROP CONSTRAINT "attendance_events_passkey_device_check";

ALTER TYPE "event_source" RENAME TO "event_source_old";
CREATE TYPE "event_source" AS ENUM ('PASSKEY', 'DEVICE_EXCEPTION', 'CORRECTION', 'INCIDENT');
ALTER TABLE "attendance_events" ALTER COLUMN "source" TYPE "event_source" USING ("source"::text::"event_source");
DROP TYPE "event_source_old";

-- BR-003: tự chấm bằng Passkey phải gắn thiết bị (giữ nguyên)
ALTER TABLE "attendance_events"
  ADD CONSTRAINT "attendance_events_passkey_device_check" CHECK ("source" <> 'PASSKEY' OR "device_id" IS NOT NULL);

ALTER TABLE "users" DROP COLUMN "no_suitable_device";
