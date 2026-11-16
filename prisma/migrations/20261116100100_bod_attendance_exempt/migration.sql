-- ADR-016: "Không chấm công" đi theo vai trò BOD — một nguồn duy nhất. Cột users.attendance_exempt giữ lại (8 truy vấn đang lọc
-- theo cột này) nhưng chỉ trigger ghi: thêm vai trò BOD → true, gỡ BOD → false. Gán vai trò ở SCR-018 hay bootstrap đều đi qua đây.
CREATE FUNCTION "user_roles_sync_bod"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE uid uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."role" <> 'BOD' THEN RETURN NULL; END IF;
    uid := OLD."user_id";
  ELSE
    IF NEW."role" <> 'BOD' AND (TG_OP = 'INSERT' OR OLD."role" <> 'BOD') THEN RETURN NULL; END IF;
    uid := NEW."user_id";
  END IF;
  UPDATE "users" u
     SET "attendance_exempt" = EXISTS (SELECT 1 FROM "user_roles" r WHERE r."user_id" = uid AND r."role" = 'BOD')
   WHERE u."id" = uid;
  RETURN NULL;
END $$;

CREATE TRIGGER "user_roles_sync_bod"
  AFTER INSERT OR UPDATE OR DELETE ON "user_roles"
  FOR EACH ROW
  EXECUTE FUNCTION "user_roles_sync_bod"();

-- Người đang đánh dấu "Không chấm công" (đặt tay trước đây) → cấp vai trò BOD để giữ nguyên; rồi đồng bộ cột theo vai trò
INSERT INTO "user_roles" ("user_id", "role") SELECT "id", 'BOD' FROM "users" WHERE "attendance_exempt" ON CONFLICT DO NOTHING;
UPDATE "users" u SET "attendance_exempt" = EXISTS (SELECT 1 FROM "user_roles" r WHERE r."user_id" = u."id" AND r."role" = 'BOD');

-- Chức vụ "BOD" trùng với vai trò BOD → bỏ khỏi danh mục chức vụ (người đang giữ để trống chức vụ, HR chọn lại)
UPDATE "users" SET "position_id" = NULL WHERE "position_id" IN (SELECT "id" FROM "positions" WHERE "name" = 'BOD');
DELETE FROM "positions" WHERE "name" = 'BOD';
