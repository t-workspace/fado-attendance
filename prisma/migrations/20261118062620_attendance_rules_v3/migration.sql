-- CreateEnum
CREATE TYPE "offday_mode" AS ENUM ('SHIFT', 'OVERTIME');

-- CreateTable
CREATE TABLE "offday_work_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "work_date" DATE NOT NULL,
    "mode" "offday_mode" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "offday_work_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "offday_work_requests_idempotency_key_key" ON "offday_work_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "offday_work_requests_status_created_at_idx" ON "offday_work_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "offday_work_requests_user_id_status_idx" ON "offday_work_requests"("user_id", "status");

-- AddForeignKey
ALTER TABLE "offday_work_requests" ADD CONSTRAINT "offday_work_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offday_work_requests" ADD CONSTRAINT "offday_work_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay — quy tắc chấm công v3 (PO 18/11/2026; BR-006, BR-007, BR-008, BR-037, ADR-016 sửa) =====

-- BR-037 — đơn làm ngày nghỉ: một ngày, lý do, duyệt / từ chối như mọi đơn (BR-001, BR-027)
ALTER TABLE "offday_work_requests"
  ADD CONSTRAINT "offday_work_requests_reason_check" CHECK (length(btrim("reason")) BETWEEN 1 AND 500),
  ADD CONSTRAINT "offday_work_requests_reviewed_check" CHECK ("status" IN ('PENDING', 'CANCELLED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)),
  ADD CONSTRAINT "offday_work_requests_reject_note_check" CHECK ("status" <> 'REJECTED' OR length(btrim(coalesce("review_note", ''))) > 0),
  ADD CONSTRAINT "offday_work_requests_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id");
-- Một đơn đang chờ / đã duyệt mỗi người mỗi ngày
CREATE UNIQUE INDEX "offday_work_requests_one_active_per_day" ON "offday_work_requests" ("user_id", "work_date") WHERE "status" IN ('PENDING', 'APPROVED');

-- ADR-016 sửa 18/11/2026 — "Miễn chấm công" do HR bật cho từng người, không còn đi theo vai trò BOD. Giữ nguyên giá trị hiện có.
DROP TRIGGER IF EXISTS "user_roles_sync_bod" ON "user_roles";
DROP FUNCTION IF EXISTS "user_roles_sync_bod"();

-- BR-006 / BR-008 sửa 18/11/2026 — khung chấm 05:00–23:59 ("Ngoài thời gian làm việc" khi ngoài khung), bỏ hạn vào muộn
-- (late_limit = lunch_start nghĩa là không có mốc). Bộ giờ đang áp dụng được chép sang ngày 19/11/2026 với khung mới;
-- các bộ HR đặt cho ngày sau đó cũng đổi khung. Ngày trước 19/11 giữ nguyên để công cũ không đổi (ADR-007).
INSERT INTO "work_schedules" ("id", "effective_from", "check_open", "work_start", "late_limit", "lunch_start", "lunch_end", "work_end", "check_close", "note", "updated_at")
SELECT gen_random_uuid(), DATE '2026-11-19', 300, s."work_start", s."lunch_start", s."lunch_start", s."lunch_end", s."work_end", 1439,
       'Quy tắc chấm công v3: chấm 05:00–24:00, tính công theo buổi (PO 18/11/2026)', now()
FROM "work_schedules" s
WHERE s."effective_from" <= DATE '2026-11-19'
ORDER BY s."effective_from" DESC
LIMIT 1
ON CONFLICT ("effective_from") DO NOTHING;

UPDATE "work_schedules"
   SET "check_open" = LEAST("check_open", 300), "check_close" = 1439, "late_limit" = "lunch_start", "updated_at" = now()
 WHERE "effective_from" >= DATE '2026-11-19';
