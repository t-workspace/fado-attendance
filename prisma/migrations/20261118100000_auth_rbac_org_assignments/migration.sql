-- Phase demo (PO 18/11/2026) — M15: đăng nhập email + mật khẩu (ADR-018), RBAC user → role → permission lưu bảng (ADR-019),
-- mô hình tổ chức nhiều công ty: một nhân viên nhiều công ty / nhiều vị trí, mỗi phân công có quản lý trực tiếp (ADR-020).

-- ===== 1. Tài khoản: mật khẩu, khoá, phiên bản token =====
ALTER TABLE "users"
  ADD COLUMN "password_hash" TEXT,
  ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "disabled_at" TIMESTAMPTZ(6),
  ADD COLUMN "failed_login_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "locked_until" TIMESTAMPTZ(6),
  ADD COLUMN "last_login_at" TIMESTAMPTZ(6),
  ALTER COLUMN "sso_subject" DROP NOT NULL;
ALTER TABLE "users" ADD CONSTRAINT "users_login_counters_check" CHECK ("failed_login_count" >= 0 AND "token_version" >= 0);
-- Băm mật khẩu đúng định dạng lib/password.ts: scrypt$N$r$p$salt$hash
ALTER TABLE "users" ADD CONSTRAINT "users_password_hash_check" CHECK ("password_hash" IS NULL OR "password_hash" LIKE 'scrypt$%');

-- ===== 2. Cây công ty, phòng ban → bộ phận, nơi làm việc =====
ALTER TABLE "companies" ADD COLUMN "parent_id" UUID;
CREATE INDEX "companies_parent_id_idx" ON "companies"("parent_id");
ALTER TABLE "companies" ADD CONSTRAINT "companies_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "companies" ADD CONSTRAINT "companies_parent_not_self_check" CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

ALTER TABLE "departments" ADD COLUMN "parent_id" UUID;
CREATE INDEX "departments_parent_id_idx" ON "departments"("parent_id");
-- Bộ phận phải cùng công ty với phòng ban cha (FK ghép; MATCH SIMPLE bỏ qua khi parent_id NULL)
ALTER TABLE "departments" ADD CONSTRAINT "departments_parent_id_company_id_fkey" FOREIGN KEY ("parent_id", "company_id") REFERENCES "departments"("id", "company_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "departments" ADD CONSTRAINT "departments_parent_not_self_check" CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

-- Cây (công ty, phòng ban) không vòng — server kiểm trước để báo lỗi dễ hiểu; trigger chặn lần cuối
CREATE FUNCTION "tree_no_cycle"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cur uuid := NEW."parent_id"; depth int := 0;
BEGIN
  WHILE cur IS NOT NULL AND depth < 100 LOOP
    IF cur = NEW."id" THEN
      RAISE EXCEPTION 'tree_cycle' USING ERRCODE = 'check_violation';
    END IF;
    EXECUTE format('SELECT "parent_id" FROM %I WHERE "id" = $1', TG_TABLE_NAME) INTO cur USING cur;
    depth := depth + 1;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER "companies_no_cycle" BEFORE INSERT OR UPDATE OF "parent_id" ON "companies" FOR EACH ROW EXECUTE FUNCTION "tree_no_cycle"();
CREATE TRIGGER "departments_no_cycle" BEFORE INSERT OR UPDATE OF "parent_id" ON "departments" FOR EACH ROW EXECUTE FUNCTION "tree_no_cycle"();

CREATE TABLE "work_locations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "work_locations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "work_locations_name_key" ON "work_locations"("name");
ALTER TABLE "work_locations" ADD CONSTRAINT "work_locations_name_check" CHECK (btrim("name") = "name" AND length("name") BETWEEN 1 AND 150);

-- ===== 3. Phân công (EMPLOYEE_ASSIGNMENTS) =====
CREATE TYPE "employment_type" AS ENUM ('FULL_TIME', 'PART_TIME', 'PROBATION', 'INTERN', 'CONTRACTOR');

CREATE TABLE "employee_assignments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "department_id" UUID,
    "position_id" UUID,
    "manager_id" UUID,
    "work_location_id" UUID,
    "employment_type" "employment_type" NOT NULL DEFAULT 'FULL_TIME',
    "start_date" DATE,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "employee_assignments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "employee_assignments_user_id_idx" ON "employee_assignments"("user_id");
CREATE INDEX "employee_assignments_manager_id_idx" ON "employee_assignments"("manager_id");
CREATE INDEX "employee_assignments_company_id_idx" ON "employee_assignments"("company_id");
CREATE INDEX "employee_assignments_department_id_idx" ON "employee_assignments"("department_id");
CREATE INDEX "employee_assignments_position_id_idx" ON "employee_assignments"("position_id");
CREATE INDEX "employee_assignments_work_location_id_idx" ON "employee_assignments"("work_location_id");
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_department_id_company_id_fkey" FOREIGN KEY ("department_id", "company_id") REFERENCES "departments"("id", "company_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_work_location_id_fkey" FOREIGN KEY ("work_location_id") REFERENCES "work_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- BR-034 / BR-001: không ai là quản lý của chính mình
ALTER TABLE "employee_assignments" ADD CONSTRAINT "employee_assignments_manager_not_self_check" CHECK ("manager_id" IS NULL OR "manager_id" <> "user_id");
-- Đúng một phân công chính mỗi người (unique một phần)
CREATE UNIQUE INDEX "employee_assignments_one_primary_key" ON "employee_assignments"("user_id") WHERE "is_primary";
-- Không trùng phân công (cùng công ty, phòng ban, vị trí) — NULL coi như bằng nhau (index biểu thức: Prisma không quản lý, không báo lệch)
CREATE UNIQUE INDEX "employee_assignments_unique_slot_key" ON "employee_assignments"("user_id", "company_id",
  COALESCE("department_id", '00000000-0000-0000-0000-000000000000'::uuid), COALESCE("position_id", '00000000-0000-0000-0000-000000000000'::uuid));

-- BR-034: tuyến báo cáo (qua mọi phân công) không tạo vòng (A → B → A)
CREATE FUNCTION "employee_assignments_manager_no_cycle"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."manager_id" IS NULL THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    WITH RECURSIVE chain(id, depth) AS (
      SELECT NEW."manager_id", 1
      UNION
      SELECT a."manager_id", c.depth + 1 FROM "employee_assignments" a JOIN chain c ON a."user_id" = c.id
      WHERE a."manager_id" IS NOT NULL AND a."id" <> NEW."id" AND c.depth < 100
    )
    SELECT 1 FROM chain WHERE id = NEW."user_id"
  ) THEN
    RAISE EXCEPTION 'manager_cycle' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "employee_assignments_manager_no_cycle"
  BEFORE INSERT OR UPDATE OF "manager_id", "user_id" ON "employee_assignments"
  FOR EACH ROW EXECUTE FUNCTION "employee_assignments_manager_no_cycle"();

-- Chuyển dữ liệu cũ: users.(company, department, position, manager) → một phân công chính
INSERT INTO "employee_assignments" ("id", "user_id", "company_id", "department_id", "position_id", "manager_id", "is_primary", "updated_at")
SELECT gen_random_uuid(), u."id", u."company_id", u."department_id", u."position_id", u."manager_id", true, CURRENT_TIMESTAMP
FROM "users" u WHERE u."company_id" IS NOT NULL;

DROP TRIGGER IF EXISTS "users_manager_no_cycle" ON "users";
DROP FUNCTION IF EXISTS "users_manager_no_cycle"();
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_manager_not_self_check";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_department_needs_company_check";
ALTER TABLE "users" DROP CONSTRAINT "users_company_id_fkey";
ALTER TABLE "users" DROP CONSTRAINT "users_department_id_company_id_fkey";
ALTER TABLE "users" DROP CONSTRAINT "users_manager_id_fkey";
ALTER TABLE "users" DROP CONSTRAINT "users_position_id_fkey";
DROP INDEX "users_company_id_idx";
DROP INDEX "users_department_id_idx";
DROP INDEX "users_manager_id_idx";
DROP INDEX "users_position_id_idx";
ALTER TABLE "users" DROP COLUMN "company_id", DROP COLUMN "department_id", DROP COLUMN "manager_id", DROP COLUMN "position_id";

-- ===== 4. RBAC: roles, permissions, role_permissions, user_roles =====
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "implicit" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");
ALTER TABLE "roles" ADD CONSTRAINT "roles_code_check" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{1,39}$');
ALTER TABLE "roles" ADD CONSTRAINT "roles_name_check" CHECK (btrim("name") = "name" AND length("name") BETWEEN 1 AND 60);
-- Vai trò ngầm định luôn là vai trò hệ thống
ALTER TABLE "roles" ADD CONSTRAINT "roles_implicit_system_check" CHECK (NOT "implicit" OR "is_system");

CREATE TABLE "permissions" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group_name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "permissions_pkey" PRIMARY KEY ("code")
);

CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_code" TEXT NOT NULL,
    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_code")
);
CREATE INDEX "role_permissions_permission_code_idx" ON "role_permissions"("permission_code");
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "permissions"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- Vai trò hệ thống (PO 18/11/2026): Admin chỉ cấu hình Wi-Fi văn phòng, người dùng, vai trò; HR quản lý nhân sự + cấu hình điểm;
-- SOLACE_STAFF phục vụ nước, xác nhận đổi nước bằng điểm; BOD xem báo cáo (miễn chấm công)
INSERT INTO "roles" ("id", "code", "name", "description", "is_system", "implicit", "updated_at") VALUES
  (gen_random_uuid(), 'EMPLOYEE', 'Nhân viên', 'Mọi người dùng — chấm công, đơn từ, điểm, đổi quà', true, true, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'MANAGER', 'Quản lý trực tiếp', 'Tự có khi là quản lý trực tiếp ở một phân công của người khác — duyệt đơn', true, true, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'HR', 'HR', 'Nhân sự, thiết bị, sự cố, giờ làm, lịch, nội quy, bảng công, cấu hình điểm, ngân sách quà', true, false, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'BOD', 'BOD', 'Ban giám đốc — xem bảng công, chi phí quà; miễn chấm công', true, false, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'ADMIN', 'Admin hệ thống', 'Wi-Fi văn phòng, tài khoản người dùng, vai trò & quyền, nhật ký', true, false, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'SOLACE_STAFF', 'Nhân viên Solace', 'Phục vụ nước, cập nhật món còn / hết, xác nhận phiếu đổi nước bằng điểm', true, false, CURRENT_TIMESTAMP);

-- Danh mục quyền = lib/permissions.ts (tests/rbac.test.ts đối chiếu)
INSERT INTO "permissions" ("code", "name", "group_name", "sort_order") VALUES
  ('request.review', 'Duyệt đơn của nhân viên mình', 'Quản lý', 10),
  ('employee.manage', 'Hồ sơ, phân công nhân viên; danh mục tổ chức', 'Nhân sự', 20),
  ('user.create', 'Tạo tài khoản người dùng', 'Nhân sự', 21),
  ('device.review', 'Duyệt thiết bị, ngoại lệ thiết bị', 'Nhân sự', 22),
  ('incident.manage', 'Sự cố, báo lỗi chấm công', 'Nhân sự', 23),
  ('schedule.manage', 'Giờ làm việc', 'Nhân sự', 24),
  ('attendance_settings.manage', 'Lịch nghỉ lễ, nội quy, lời chúc', 'Nhân sự', 25),
  ('attendance.void', 'Gỡ lần chấm nhầm', 'Nhân sự', 26),
  ('timesheet.view', 'Xem bảng công, xuất Excel', 'Báo cáo', 30),
  ('timesheet.detail', 'Chi tiết ngày công: selfie, ví điểm người khác', 'Báo cáo', 31),
  ('rewards_report.view', 'Báo cáo chi phí quà', 'Báo cáo', 32),
  ('points.adjust', 'Điều chỉnh điểm tay', 'Điểm thưởng', 40),
  ('reward_rules.manage', 'Cấu hình điểm (hộp quà ngẫu nhiên, chuỗi, hạng), ngân sách quà', 'Điểm thưởng', 41),
  ('solace.catalog', 'Danh mục món Solace, còn / tạm hết', 'Solace', 50),
  ('solace.counter', 'Xác nhận phiếu đổi quà', 'Solace', 51),
  ('network.manage', 'Wi-Fi / IP văn phòng', 'Hệ thống', 60),
  ('user.manage', 'Khoá / mở tài khoản, đặt lại mật khẩu', 'Hệ thống', 61),
  ('user_roles.manage', 'Gán vai trò cho người dùng', 'Hệ thống', 62),
  ('roles.manage', 'Vai trò & quyền', 'Hệ thống', 63),
  ('audit.view', 'Nhật ký thao tác', 'Hệ thống', 64);

INSERT INTO "role_permissions" ("role_id", "permission_code")
SELECT r."id", p.code FROM "roles" r JOIN (VALUES
  ('MANAGER', 'request.review'),
  ('HR', 'employee.manage'), ('HR', 'user.create'), ('HR', 'device.review'), ('HR', 'incident.manage'), ('HR', 'schedule.manage'),
  ('HR', 'attendance_settings.manage'), ('HR', 'attendance.void'), ('HR', 'timesheet.view'), ('HR', 'timesheet.detail'),
  ('HR', 'rewards_report.view'), ('HR', 'points.adjust'), ('HR', 'reward_rules.manage'),
  ('BOD', 'timesheet.view'), ('BOD', 'rewards_report.view'),
  ('ADMIN', 'network.manage'), ('ADMIN', 'user.create'), ('ADMIN', 'user.manage'), ('ADMIN', 'user_roles.manage'), ('ADMIN', 'roles.manage'),
  ('ADMIN', 'audit.view'),
  ('SOLACE_STAFF', 'solace.catalog'), ('SOLACE_STAFF', 'solace.counter')
) AS p(role, code) ON r."code" = p.role;

-- user_roles: enum "role" → role_id (SOLACE_MANAGER đổi lại thành SOLACE_STAFF theo PO 18/11/2026)
ALTER TABLE "user_roles" ADD COLUMN "role_id" UUID, ADD COLUMN "granted_by_id" UUID;
UPDATE "user_roles" ur SET "role_id" = r."id"
  FROM "roles" r WHERE r."code" = CASE ur."role"::text WHEN 'SOLACE_MANAGER' THEN 'SOLACE_STAFF' ELSE ur."role"::text END;
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_pkey";
ALTER TABLE "user_roles" DROP COLUMN "role";
ALTER TABLE "user_roles" ALTER COLUMN "role_id" SET NOT NULL;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id", "role_id");
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");
CREATE INDEX "user_roles_granted_by_id_idx" ON "user_roles"("granted_by_id");
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP TYPE "role";

-- Vai trò ngầm định (EMPLOYEE, MANAGER) không gán tay
CREATE FUNCTION "user_roles_no_implicit"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "roles" r WHERE r."id" = NEW."role_id" AND r."implicit") THEN
    RAISE EXCEPTION 'implicit_role' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "user_roles_no_implicit" BEFORE INSERT OR UPDATE OF "role_id" ON "user_roles" FOR EACH ROW EXECUTE FUNCTION "user_roles_no_implicit"();

-- BOD miễn chấm công (PO 18/11/2026, ADR-016 sửa lần 2): gán vai trò BOD → bật attendance_exempt; gỡ BOD không tự tắt (HR quyết ở SCR-024)
CREATE FUNCTION "user_roles_bod_exempt"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "roles" r WHERE r."id" = NEW."role_id" AND r."code" = 'BOD') THEN
    UPDATE "users" SET "attendance_exempt" = true WHERE "id" = NEW."user_id" AND NOT "attendance_exempt";
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER "user_roles_bod_exempt" AFTER INSERT ON "user_roles" FOR EACH ROW EXECUTE FUNCTION "user_roles_bod_exempt"();
UPDATE "users" u SET "attendance_exempt" = true
 WHERE EXISTS (SELECT 1 FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."role_id" WHERE ur."user_id" = u."id" AND r."code" = 'BOD');
