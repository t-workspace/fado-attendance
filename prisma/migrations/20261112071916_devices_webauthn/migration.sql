-- CreateEnum
CREATE TYPE "device_status" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "challenge_purpose" AS ENUM ('REGISTER', 'CHECK_IN', 'CHECK_OUT');

-- CreateTable
CREATE TABLE "devices" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "status" "device_status" NOT NULL DEFAULT 'PENDING',
    "credential_id" BYTEA NOT NULL,
    "credential_public_key" BYTEA NOT NULL,
    "sign_count" BIGINT NOT NULL,
    "transports" TEXT[],
    "backup_eligible" BOOLEAN NOT NULL,
    "backup_state" BOOLEAN NOT NULL,
    "device_public_key" JSONB,
    "user_agent" TEXT,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webauthn_challenges" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "challenge_purpose" NOT NULL,
    "challenge" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webauthn_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "devices_credential_id_key" ON "devices"("credential_id");

-- CreateIndex
CREATE INDEX "devices_status_idx" ON "devices"("status");

-- CreateIndex
CREATE INDEX "devices_user_id_idx" ON "devices"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "webauthn_challenges_challenge_key" ON "webauthn_challenges"("challenge");

-- CreateIndex
CREATE INDEX "webauthn_challenges_user_id_purpose_idx" ON "webauthn_challenges"("user_id", "purpose");

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webauthn_challenges" ADD CONSTRAINT "webauthn_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

-- BR-002: mỗi người tối đa một thiết bị "Đang dùng"; UC-002 E4: tối đa một thiết bị "Chờ duyệt"
CREATE UNIQUE INDEX "devices_one_active_per_user" ON "devices"("user_id") WHERE "status" = 'ACTIVE';
CREATE UNIQUE INDEX "devices_one_pending_per_user" ON "devices"("user_id") WHERE "status" = 'PENDING';

ALTER TABLE "devices"
  ADD CONSTRAINT "devices_sign_count_check" CHECK ("sign_count" >= 0),
  -- Ra khỏi "Chờ duyệt" thì phải có thời điểm xử lý (người duyệt NULL khi hệ thống tự hủy — E4)
  ADD CONSTRAINT "devices_reviewed_check" CHECK ("status" = 'PENDING' OR "reviewed_at" IS NOT NULL),
  -- BR-001: không tự duyệt thiết bị của mình
  ADD CONSTRAINT "devices_not_self_review_check" CHECK ("reviewed_by_id" IS NULL OR "reviewed_by_id" <> "user_id");

ALTER TABLE "webauthn_challenges"
  ADD CONSTRAINT "webauthn_challenges_expiry_check" CHECK ("expires_at" > "created_at"),
  ADD CONSTRAINT "webauthn_challenges_used_check" CHECK ("used_at" IS NULL OR "used_at" >= "created_at");
