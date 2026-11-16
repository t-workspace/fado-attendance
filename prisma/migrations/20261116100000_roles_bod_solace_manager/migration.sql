-- PO 16/11/2026: chia vai trò HR, BOD, Admin, Nhân viên (User, ngầm định), Quản lý Solace; nhiều người cùng một vai trò.
-- Đổi tên "Quầy Solace" → "Quản lý Solace" (thêm quyền danh mục món) và thêm vai trò BOD.
-- Tách migration: giá trị enum mới chỉ dùng được sau khi transaction thêm nó đã commit.
ALTER TYPE "role" RENAME VALUE 'SOLACE_STAFF' TO 'SOLACE_MANAGER';
ALTER TYPE "role" ADD VALUE 'BOD';
