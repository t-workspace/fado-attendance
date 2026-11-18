# Fado Attendance

Web app PWA chấm công nội bộ của Fado: chấm vào/ra bằng vân tay/FaceID (Passkey) trên Wi-Fi văn phòng, kèm lời chúc, điểm thưởng, chuỗi đúng giờ, hạng chuyên cần và đổi quà Solace. Tài liệu nghiệp vụ và thiết kế ở `docs/` (bắt đầu từ `docs/GUIDE.md`).

## Chạy trên máy

Yêu cầu: Node.js LTS, pnpm (`corepack enable pnpm`). Không cần Docker.

```bash
cp .env.example .env      # rồi điền giá trị (xem bên dưới)
pnpm install
pnpm db:migrate:dev       # tạo/cập nhật bảng trên database dev (Neon)
pnpm db:seed              # người dùng thử cho từng vai trò
pnpm dev                  # http://localhost:3000
```

Đăng nhập thử theo vai trò (Nhân viên, HR, Admin, Quầy Solace) ở `/login` khi `DEV_LOGIN=1` — chỉ có trên máy làm việc, không có trên bản thật.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | PostgreSQL cho app. Local: Neon **Pooled connection** (host có `-pooler`, `?sslmode=verify-full&channel_binding=require`); Production: Postgres trên Coolify |
| `DIRECT_URL` | Chỉ local: Neon **Direct connection** (bỏ `-pooler`, `?sslmode=require&channel_binding=require`) cho Prisma CLI (migrate, studio). Không đặt thì CLI dùng `DATABASE_URL` |
| `SESSION_SECRET` | Ký cookie phiên, ≥ 32 ký tự |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `OIDC_POST_LOGOUT_REDIRECT_URI` | Fado SSO |
| `ADMIN_EMAILS`, `HR_EMAILS`, `SOLACE_EMAILS` | Vai trò cấp khi đăng nhập lần đầu (email, cách nhau bằng dấu phẩy) |
| `DEV_LOGIN` | `1` = bật đăng nhập thử (bị bỏ qua ở production) |
| `TRUSTED_PROXY_HOPS` | Số proxy tin cậy trước app, để lấy IP thật |
| `APP_TIMEZONE` | Mặc định `Asia/Ho_Chi_Minh` |

## Lệnh hay dùng

`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · `pnpm db:studio`

## Phát hành

Kiểm tra bằng skill `pre-release-check`, đưa lên mạng bằng skill `deploy-coolify` (`https://attendance.fadoai.com`). Container tự chạy migration trước khi khởi động (`docker/entrypoint.sh`).
