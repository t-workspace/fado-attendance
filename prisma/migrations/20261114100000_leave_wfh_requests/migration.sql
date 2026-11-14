-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "day_part" AS ENUM ('FULL', 'AM', 'PM');

-- CreateEnum
CREATE TYPE "leave_type" AS ENUM ('ANNUAL', 'SICK', 'UNPAID', 'OTHER');

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "part" "day_part" NOT NULL DEFAULT 'FULL',
    "leave_type" "leave_type" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wfh_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "from_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "part" "day_part" NOT NULL DEFAULT 'FULL',
    "reason" TEXT NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "wfh_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leave_requests_idempotency_key_key" ON "leave_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "leave_requests_status_created_at_idx" ON "leave_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "leave_requests_user_id_status_idx" ON "leave_requests"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "wfh_requests_idempotency_key_key" ON "wfh_requests"("idempotency_key");

-- CreateIndex
CREATE INDEX "wfh_requests_status_created_at_idx" ON "wfh_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "wfh_requests_user_id_status_idx" ON "wfh_requests"("user_id", "status");

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wfh_requests" ADD CONSTRAINT "wfh_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wfh_requests" ADD CONSTRAINT "wfh_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7; BR-001, BR-025, BR-027, BR-033) =====
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "leave_requests"
  ADD CONSTRAINT "leave_requests_range_check" CHECK ("from_date" <= "to_date"),
  -- Nửa ngày chỉ một ngày (BR-025)
  ADD CONSTRAINT "leave_requests_half_one_day_check" CHECK ("part" = 'FULL' OR "from_date" = "to_date"),
  ADD CONSTRAINT "leave_requests_max_range_check" CHECK ("to_date" - "from_date" <= 31),
  ADD CONSTRAINT "leave_requests_reason_check" CHECK (length(btrim("reason")) BETWEEN 1 AND 500),
  ADD CONSTRAINT "leave_requests_reviewed_check" CHECK ("status" IN ('PENDING', 'CANCELLED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)),
  -- Từ chối phải có lý do (BR-027)
  ADD CONSTRAINT "leave_requests_reject_note_check" CHECK ("status" <> 'REJECTED' OR length(btrim(coalesce("review_note", ''))) > 0),
  -- Không tự duyệt (BR-001)
  ADD CONSTRAINT "leave_requests_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id"),
  -- Không trùng ngày giữa các đơn nghỉ đang chờ / đã duyệt của cùng người (BR-025)
  ADD CONSTRAINT "leave_requests_no_overlap" EXCLUDE USING gist ("user_id" WITH =, daterange("from_date", "to_date", '[]') WITH &&)
    WHERE ("status" IN ('PENDING', 'APPROVED'));

ALTER TABLE "wfh_requests"
  ADD CONSTRAINT "wfh_requests_range_check" CHECK ("from_date" <= "to_date"),
  ADD CONSTRAINT "wfh_requests_half_one_day_check" CHECK ("part" = 'FULL' OR "from_date" = "to_date"),
  ADD CONSTRAINT "wfh_requests_max_range_check" CHECK ("to_date" - "from_date" <= 31),
  ADD CONSTRAINT "wfh_requests_reason_check" CHECK (length(btrim("reason")) BETWEEN 1 AND 500),
  ADD CONSTRAINT "wfh_requests_reviewed_check" CHECK ("status" IN ('PENDING', 'CANCELLED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)),
  ADD CONSTRAINT "wfh_requests_reject_note_check" CHECK ("status" <> 'REJECTED' OR length(btrim(coalesce("review_note", ''))) > 0),
  ADD CONSTRAINT "wfh_requests_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id"),
  ADD CONSTRAINT "wfh_requests_no_overlap" EXCLUDE USING gist ("user_id" WITH =, daterange("from_date", "to_date", '[]') WITH &&)
    WHERE ("status" IN ('PENDING', 'APPROVED'));
