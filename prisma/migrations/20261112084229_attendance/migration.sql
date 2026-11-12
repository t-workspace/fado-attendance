-- CreateEnum
CREATE TYPE "network_kind" AS ENUM ('ALLOW', 'BLOCK');

-- CreateEnum
CREATE TYPE "attendance_kind" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "event_source" AS ENUM ('PASSKEY', 'DEVICE_EXCEPTION', 'PROXY', 'CORRECTION', 'INCIDENT');

-- CreateTable
CREATE TABLE "office_networks" (
    "id" UUID NOT NULL,
    "cidr" cidr NOT NULL,
    "kind" "network_kind" NOT NULL,
    "label" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "office_networks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_events" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "attendance_kind" NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL,
    -- BR-031: ngày công = ngày giờ VN của occurred_at (generated column — ứng dụng không ghi)
    "work_date" DATE GENERATED ALWAYS AS (("occurred_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) STORED,
    "source" "event_source" NOT NULL,
    "device_id" UUID,
    "ip" INET,
    "selfie_missing" BOOLEAN NOT NULL DEFAULT false,
    "not_me_reported_at" TIMESTAMPTZ(6),
    "created_by_id" UUID NOT NULL,
    "reason" TEXT,
    "voided_at" TIMESTAMPTZ(6),
    "voided_by_id" UUID,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "office_networks_cidr_key" ON "office_networks"("cidr");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_events_idempotency_key_key" ON "attendance_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "attendance_events_user_id_work_date_idx" ON "attendance_events"("user_id", "work_date");

-- CreateIndex
CREATE INDEX "attendance_events_work_date_idx" ON "attendance_events"("work_date");

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_events" ADD CONSTRAINT "attendance_events_voided_by_id_fkey" FOREIGN KEY ("voided_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

-- BR-006: mỗi người tối đa một lần chấm vào còn hiệu lực mỗi ngày
CREATE UNIQUE INDEX "attendance_events_one_in_per_day" ON "attendance_events"("user_id", "work_date") WHERE "kind" = 'IN' AND "voided_at" IS NULL;

ALTER TABLE "attendance_events"
  -- BR-023: chấm hộ phải có lý do; BR-003: tự chấm bằng Passkey phải gắn thiết bị
  ADD CONSTRAINT "attendance_events_proxy_reason_check" CHECK ("source" <> 'PROXY' OR "reason" IS NOT NULL),
  ADD CONSTRAINT "attendance_events_passkey_device_check" CHECK ("source" <> 'PASSKEY' OR "device_id" IS NOT NULL),
  ADD CONSTRAINT "attendance_events_voided_check" CHECK (("voided_at" IS NULL) = ("voided_by_id" IS NULL));

ALTER TABLE "office_networks"
  ADD CONSTRAINT "office_networks_label_check" CHECK (length(btrim("label")) > 0);
