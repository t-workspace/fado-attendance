-- ADR-014: dùng mã lỗi mặc định (P0001) để câu báo lỗi "chỉ cho phép thêm" đi tới ứng dụng nguyên vẹn
-- (restrict_violation bị Prisma dịch nhầm thành "Foreign key constraint violated").
CREATE OR REPLACE FUNCTION forbid_update_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Bảng % chỉ cho phép thêm (ADR-014)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
