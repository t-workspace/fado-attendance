-- M6-01 (FR-024): nội quy chấm công + điều khoản dữ liệu, lượt đồng ý (BR-021)

-- CreateTable
CREATE TABLE "policy_versions" (
    "id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content_md" TEXT NOT NULL,
    "effective_from" DATE NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_acceptances" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "policy_version_id" UUID NOT NULL,
    "accepted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_acceptances_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "policy_versions_version_key" ON "policy_versions"("version");

-- CreateIndex
CREATE INDEX "policy_versions_effective_from_idx" ON "policy_versions"("effective_from");

-- CreateIndex
CREATE INDEX "policy_versions_created_by_id_idx" ON "policy_versions"("created_by_id");

-- CreateIndex
CREATE INDEX "policy_acceptances_policy_version_id_idx" ON "policy_acceptances"("policy_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "policy_acceptances_user_id_policy_version_id_key" ON "policy_acceptances"("user_id", "policy_version_id");

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_policy_version_id_fkey" FOREIGN KEY ("policy_version_id") REFERENCES "policy_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "policy_versions"
  ADD CONSTRAINT "policy_versions_version_check" CHECK ("version" > 0),
  ADD CONSTRAINT "policy_versions_content_check" CHECK (length(btrim("content_md")) > 0);

-- Chỉ thêm: không sửa / xoá phiên bản đã ban hành và lượt đồng ý (bằng chứng — BR-021)
CREATE TRIGGER "policy_versions_append_only" BEFORE UPDATE OR DELETE ON "policy_versions"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();
CREATE TRIGGER "policy_acceptances_append_only" BEFORE UPDATE OR DELETE ON "policy_acceptances"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();
