-- FR-048 (PO 16/11/2026): onboarding — HR gán công ty, phòng ban, vị trí, manager rồi bấm "Hoàn tất onboarding" (BR-035);
-- chưa onboarding thì không đăng ký thiết bị được. Công ty chỉ để phân loại (không có cấu hình riêng).

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "company_id" UUID,
ADD COLUMN     "department_id" UUID,
ADD COLUMN     "onboarded_at" TIMESTAMPTZ(6),
ADD COLUMN     "onboarded_by_id" UUID;

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "head_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "departments_id_company_id_key" ON "departments"("id", "company_id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_company_id_name_key" ON "departments"("company_id", "name");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_company_id_fkey" FOREIGN KEY ("department_id", "company_id") REFERENCES "departments"("id", "company_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_onboarded_by_id_fkey" FOREIGN KEY ("onboarded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_head_id_fkey" FOREIGN KEY ("head_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "users_company_id_idx" ON "users"("company_id");
CREATE INDEX "users_department_id_idx" ON "users"("department_id");

-- FK ghép (department_id, company_id) bỏ qua khi company_id NULL (MATCH SIMPLE) → bắt buộc có công ty khi có phòng ban
ALTER TABLE "users" ADD CONSTRAINT "users_department_needs_company_check" CHECK ("department_id" IS NULL OR "company_id" IS NOT NULL);
-- Có người bấm thì phải có thời điểm
ALTER TABLE "users" ADD CONSTRAINT "users_onboarded_check" CHECK ("onboarded_by_id" IS NULL OR "onboarded_at" IS NOT NULL);
ALTER TABLE "companies" ADD CONSTRAINT "companies_name_check" CHECK (btrim("name") = "name" AND length("name") BETWEEN 1 AND 100);
ALTER TABLE "departments" ADD CONSTRAINT "departments_name_check" CHECK (btrim("name") = "name" AND length("name") BETWEEN 1 AND 100);

-- Công ty mặc định — HR đổi tên / thêm ở SCR-025
INSERT INTO "companies" ("id", "name", "updated_at") VALUES (gen_random_uuid(), 'Fado', CURRENT_TIMESTAMP);

-- Người đã đăng ký thiết bị trước khi có onboarding: coi như đã onboarding (không chặn người đang dùng); HR bổ sung thông tin sau
UPDATE "users" u SET "onboarded_at" = CURRENT_TIMESTAMP
 WHERE EXISTS (SELECT 1 FROM "devices" d WHERE d."user_id" = u."id")
    OR EXISTS (SELECT 1 FROM "device_exceptions" x WHERE x."user_id" = u."id");
