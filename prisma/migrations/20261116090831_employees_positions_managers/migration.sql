-- FR-048 (PO đổi 16/11/2026): chức vụ + quản lý trực tiếp duyệt đơn (BR-034), HR gán khi onboarding (SCR-024).
-- Vai trò (user_roles) = quyền; chức vụ (positions) = chức danh; người duyệt đơn = users.manager_id (ADR-016).

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "manager_id" UUID,
ADD COLUMN     "position_id" UUID;

-- CreateTable
CREATE TABLE "positions" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "positions_name_key" ON "positions"("name");

-- CreateIndex
CREATE INDEX "users_manager_id_idx" ON "users"("manager_id");

-- CreateIndex
CREATE INDEX "users_position_id_idx" ON "users"("position_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Tên chức vụ không rỗng, không thừa khoảng trắng
ALTER TABLE "positions" ADD CONSTRAINT "positions_name_check" CHECK (btrim("name") = "name" AND length("name") BETWEEN 1 AND 100);

-- BR-034 / BR-001: không ai là quản lý của chính mình
ALTER TABLE "users" ADD CONSTRAINT "users_manager_not_self_check" CHECK ("manager_id" IS NULL OR "manager_id" <> "id");

-- BR-034: tuyến báo cáo không được tạo vòng (A → B → A). Server kiểm trước để báo lỗi dễ hiểu; trigger chặn lần cuối.
CREATE FUNCTION "users_manager_no_cycle"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."manager_id" IS NULL THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    WITH RECURSIVE chain(id, depth) AS (
      SELECT NEW."manager_id", 1
      UNION ALL
      SELECT u."manager_id", c.depth + 1 FROM "users" u JOIN chain c ON u."id" = c.id
      WHERE u."manager_id" IS NOT NULL AND c.depth < 100
    )
    SELECT 1 FROM chain WHERE id = NEW."id"
  ) THEN
    RAISE EXCEPTION 'manager_cycle' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "users_manager_no_cycle"
  BEFORE INSERT OR UPDATE OF "manager_id" ON "users"
  FOR EACH ROW EXECUTE FUNCTION "users_manager_no_cycle"();

-- Danh mục chức vụ mặc định — HR sửa / thêm ở SCR-024
INSERT INTO "positions" ("id", "name", "sort_order", "updated_at") VALUES
  (gen_random_uuid(), 'BOD', 10, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Quản lý', 20, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Trưởng nhóm', 30, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Nhân viên', 40, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Thực tập sinh', 50, CURRENT_TIMESTAMP);
