@AGENTS.md

# Project rules
- Đọc `docs/GUIDE.md` trước khi làm bất cứ việc gì; giao diện theo `docs/STYLE_DESIGN.md` (đã Approved).
- Làm theo `docs/BACKLOG.md` (mỗi task là một lát cắt của một FR, đạt đúng các AC ghi trong task); cập nhật `docs/TRACEABILITY.md` khi xong.
- Không ghi secret (mật khẩu, token, connection string) vào code hay `docs/`; dùng `.env`, khai báo biến ở `lib/env.ts` và tên biến ở `.env.example`.
- Next.js 16: dùng `proxy.ts`, không tạo `middleware.ts`.
- Không xoá khối `nextjs-agent-rules` trong `AGENTS.md` (Next.js tự sinh lại).
- Mọi thay đổi cấu trúc dữ liệu đi qua Prisma migration; CHECK / EXCLUDE / unique một phần / trigger viết SQL trong migration (`--create-only`).
- Quyền kiểm ở server: `requireRole()`, `scopeWhere()`, `assertNotSelf()` (BR-001) — `lib/auth.ts`, `lib/rbac.ts`.
- Ghi nhiều bảng hoặc kiểm-rồi-ghi: `withTransaction()` (`lib/transaction.ts`); ghi điểm luôn `lockUser()` (ADR-008); không gọi S3/Telegram trong transaction.
- Ngày giờ theo `APP_TIMEZONE` (Asia/Ho_Chi_Minh); không suy ra ngày công từ `new Date()` trần (BR-031).
