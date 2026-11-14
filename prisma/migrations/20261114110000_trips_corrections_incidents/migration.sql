-- CreateEnum
CREATE TYPE "incident_scope" AS ENUM ('ALL', 'LIST');

-- AlterTable
ALTER TABLE "attendance_events" ADD COLUMN     "correction_request_id" UUID,
ADD COLUMN     "incident_id" UUID;

-- CreateTable
CREATE TABLE "business_trip_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "destination" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "business_trip_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correction_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "work_date" DATE NOT NULL,
    "requested_in_at" TIMESTAMPTZ(6),
    "requested_out_at" TIMESTAMPTZ(6),
    "reason" TEXT NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "correction_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "scope" "incident_scope" NOT NULL,
    "description" TEXT NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_users" (
    "incident_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "incident_users_pkey" PRIMARY KEY ("incident_id","user_id")
);

-- CreateTable
CREATE TABLE "error_reports" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "client_info" JSONB,
    "last_error_code" TEXT,
    "attendance_event_id" UUID,
    "handled_at" TIMESTAMPTZ(6),
    "handled_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "business_trip_requests_idempotency_key_key" ON "business_trip_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "business_trip_requests_status_created_at_idx" ON "business_trip_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "business_trip_requests_user_id_status_idx" ON "business_trip_requests"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "correction_requests_idempotency_key_key" ON "correction_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "correction_requests_status_created_at_idx" ON "correction_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "correction_requests_user_id_status_idx" ON "correction_requests"("user_id", "status");

-- CreateIndex
CREATE INDEX "incidents_starts_at_idx" ON "incidents"("starts_at");

-- CreateIndex
CREATE INDEX "error_reports_handled_at_created_at_idx" ON "error_reports"("handled_at", "created_at");

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_correction_request_id_fkey" FOREIGN KEY ("correction_request_id") REFERENCES "correction_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_trip_requests" ADD CONSTRAINT "business_trip_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_trip_requests" ADD CONSTRAINT "business_trip_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction_requests" ADD CONSTRAINT "correction_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction_requests" ADD CONSTRAINT "correction_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_users" ADD CONSTRAINT "incident_users_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_users" ADD CONSTRAINT "incident_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_attendance_event_id_fkey" FOREIGN KEY ("attendance_event_id") REFERENCES "attendance_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "error_reports" ADD CONSTRAINT "error_reports_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7; BR-001, BR-022, BR-024, BR-026, BR-027) =====
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "business_trip_requests"
  ADD CONSTRAINT "business_trip_requests_range_check" CHECK ("from_date" <= "to_date"),
  ADD CONSTRAINT "business_trip_requests_max_range_check" CHECK ("to_date" - "from_date" <= 31),
  ADD CONSTRAINT "business_trip_requests_destination_check" CHECK (length(btrim("destination")) BETWEEN 1 AND 200),
  ADD CONSTRAINT "business_trip_requests_purpose_check" CHECK (length(btrim("purpose")) BETWEEN 1 AND 500),
  ADD CONSTRAINT "business_trip_requests_reviewed_check" CHECK ("status" IN ('PENDING', 'CANCELLED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)),
  ADD CONSTRAINT "business_trip_requests_reject_note_check" CHECK ("status" <> 'REJECTED' OR length(btrim(coalesce("review_note", ''))) > 0),
  ADD CONSTRAINT "business_trip_requests_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id"),
  -- Không trùng ngày giữa các đơn công tác đang chờ / đã duyệt của cùng người (BR-026); trùng chéo với đơn nghỉ / WFH kiểm ở code
  ADD CONSTRAINT "business_trip_requests_no_overlap" EXCLUDE USING gist ("user_id" WITH =, daterange("from_date", "to_date", '[]') WITH &&)
    WHERE ("status" IN ('PENDING', 'APPROVED'));

ALTER TABLE "correction_requests"
  -- Ít nhất một giờ đề nghị; vào trước ra (BR-022)
  ADD CONSTRAINT "correction_requests_in_or_out_check" CHECK ("requested_in_at" IS NOT NULL OR "requested_out_at" IS NOT NULL),
  ADD CONSTRAINT "correction_requests_order_check" CHECK ("requested_in_at" IS NULL OR "requested_out_at" IS NULL OR "requested_in_at" < "requested_out_at"),
  -- Giờ đề nghị thuộc đúng ngày cần bù và trong 07:30–20:00 giờ VN (BR-022, BR-031)
  ADD CONSTRAINT "correction_requests_in_window_check" CHECK ("requested_in_at" IS NULL OR (
    ("requested_in_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = "work_date"
    AND ("requested_in_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN '07:30' AND '20:00')),
  ADD CONSTRAINT "correction_requests_out_window_check" CHECK ("requested_out_at" IS NULL OR (
    ("requested_out_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = "work_date"
    AND ("requested_out_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN '07:30' AND '20:00')),
  ADD CONSTRAINT "correction_requests_reason_check" CHECK (length(btrim("reason")) BETWEEN 1 AND 500),
  ADD CONSTRAINT "correction_requests_reviewed_check" CHECK ("status" IN ('PENDING', 'CANCELLED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)),
  ADD CONSTRAINT "correction_requests_reject_note_check" CHECK ("status" <> 'REJECTED' OR length(btrim(coalesce("review_note", ''))) > 0),
  ADD CONSTRAINT "correction_requests_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id");

-- Một đơn bù công đang chờ cho mỗi người mỗi ngày
CREATE UNIQUE INDEX "correction_requests_one_pending_per_day" ON "correction_requests" ("user_id", "work_date") WHERE "status" = 'PENDING';

ALTER TABLE "incidents"
  ADD CONSTRAINT "incidents_range_check" CHECK ("ends_at" > "starts_at"),
  ADD CONSTRAINT "incidents_description_check" CHECK (length(btrim("description")) BETWEEN 1 AND 1000);

ALTER TABLE "error_reports"
  ADD CONSTRAINT "error_reports_message_check" CHECK (length(btrim("message")) BETWEEN 1 AND 2000),
  ADD CONSTRAINT "error_reports_handled_check" CHECK (("handled_at" IS NULL) = ("handled_by_id" IS NULL));

CREATE INDEX "attendance_events_correction_request_id_idx" ON "attendance_events" ("correction_request_id") WHERE "correction_request_id" IS NOT NULL;
CREATE INDEX "attendance_events_incident_id_idx" ON "attendance_events" ("incident_id") WHERE "incident_id" IS NOT NULL;
