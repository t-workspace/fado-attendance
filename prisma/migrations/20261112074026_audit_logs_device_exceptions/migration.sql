-- CreateTable
CREATE TABLE "device_exceptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "granted_by_id" UUID NOT NULL,
    "valid_from" TIMESTAMPTZ(6) NOT NULL,
    "valid_to" TIMESTAMPTZ(6) NOT NULL,
    "reason" TEXT NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" UUID,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "device_exceptions_user_id_valid_to_idx" ON "device_exceptions"("user_id", "valid_to");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_target_type_target_id_idx" ON "audit_logs"("target_type", "target_id");

-- AddForeignKey
ALTER TABLE "device_exceptions" ADD CONSTRAINT "device_exceptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_exceptions" ADD CONSTRAINT "device_exceptions_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_exceptions" ADD CONSTRAINT "device_exceptions_revoked_by_id_fkey" FOREIGN KEY ("revoked_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

-- BR-018 (A-43): tối đa 14 ngày; lý do bắt buộc; BR-001: không tự bật cho mình
ALTER TABLE "device_exceptions"
  ADD CONSTRAINT "device_exceptions_range_check" CHECK ("valid_to" > "valid_from" AND "valid_to" <= "valid_from" + interval '14 days'),
  ADD CONSTRAINT "device_exceptions_reason_check" CHECK (length(btrim("reason")) > 0),
  ADD CONSTRAINT "device_exceptions_not_self_check" CHECK ("granted_by_id" <> "user_id"),
  ADD CONSTRAINT "device_exceptions_revoked_check" CHECK (("revoked_at" IS NULL) = ("revoked_by_id" IS NULL));

-- Một ngoại lệ hiệu lực mỗi lúc cho mỗi người (gia hạn = thu hồi cái cũ rồi bật cái mới)
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "device_exceptions"
  ADD CONSTRAINT "device_exceptions_no_overlap" EXCLUDE USING gist ("user_id" WITH =, tstzrange("valid_from", "valid_to") WITH &&) WHERE ("revoked_at" IS NULL);

-- ADR-014: nhật ký chỉ thêm — chặn sửa / xoá kể cả từ script
CREATE OR REPLACE FUNCTION forbid_update_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Bảng % chỉ cho phép thêm (ADR-014)', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_append_only" BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();
