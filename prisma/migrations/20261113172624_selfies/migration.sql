-- M6-03 (FR-022, FR-023): ảnh selfie khi chấm vào đầu ngày, tự xoá sau 60 ngày (BR-020)

-- CreateTable
CREATE TABLE "selfies" (
    "id" UUID NOT NULL,
    "attendance_event_id" UUID NOT NULL,
    "object_key" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL DEFAULT (now() + '60 days'::interval),
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "selfies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "selfies_attendance_event_id_key" ON "selfies"("attendance_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "selfies_object_key_key" ON "selfies"("object_key");

-- AddForeignKey
ALTER TABLE "selfies" ADD CONSTRAINT "selfies_attendance_event_id_fkey" FOREIGN KEY ("attendance_event_id") REFERENCES "attendance_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "selfies"
  ADD CONSTRAINT "selfies_size_check" CHECK ("size_bytes" > 0),
  ADD CONSTRAINT "selfies_expiry_check" CHECK ("expires_at" > "created_at");

-- Cron API-024: ảnh còn trên storage đã quá hạn
CREATE INDEX "selfies_expires_at_live_idx" ON "selfies" ("expires_at") WHERE "deleted_at" IS NULL;
