# Fado Attendance

Web app PWA chấm công nội bộ của Fado: chấm vào/ra bằng vân tay/FaceID (Passkey) trên Wi-Fi văn phòng, kèm lời chúc, điểm thưởng, chuỗi đúng giờ, hạng chuyên cần và đổi quà Solace. Tài liệu nghiệp vụ và thiết kế ở `docs/` (bắt đầu từ `docs/GUIDE.md`).

## Chạy trên máy

Yêu cầu: Node.js LTS, pnpm (`corepack enable pnpm`). Không cần Docker.

```bash
cp .env.example .env      # rồi điền giá trị (xem bên dưới)
pnpm install
pnpm db:migrate:dev       # tạo/cập nhật bảng trên database dev (Neon)
pnpm db:seed              # dữ liệu demo: 4 công ty, 16 tài khoản, ngày công 28/10 → hôm nay
pnpm dev                  # http://localhost:3000
```

Bản demo đăng nhập ở `/login` bằng **email công ty + mật khẩu** (tài khoản do `pnpm db:seed` tạo, mật khẩu ban đầu = `SEED_DEFAULT_PASSWORD` trong `.env`; `pnpm db:seed --reset-passwords` đặt lại). Fado SSO bật ở bản chính thức (`AUTH_SSO_LOGIN=1`, `AUTH_PASSWORD_LOGIN=0`). Access token sống 12 giờ, không có refresh token; ứng dụng khác lấy token qua `POST /api/auth/token` và gửi `Authorization: Bearer`.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | PostgreSQL cho app. Local: Neon **Pooled connection** (host có `-pooler`, `?sslmode=verify-full&channel_binding=require`); Production: Postgres trên Coolify |
| `DIRECT_URL` | Chỉ local: Neon **Direct connection** (bỏ `-pooler`, `?sslmode=require&channel_binding=require`) cho Prisma CLI (migrate, studio). Không đặt thì CLI dùng `DATABASE_URL` |
| `SESSION_SECRET` | Ký access token (JWT 12 giờ), ≥ 32 ký tự |
| `AUTH_PASSWORD_LOGIN`, `AUTH_SSO_LOGIN` | Cách đăng nhập: demo `1` / `0`; chính thức `0` / `1` (ADR-018) |
| `SEED_DEFAULT_PASSWORD` | Mật khẩu ban đầu cho tài khoản demo do `pnpm db:seed` tạo |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI`, `OIDC_POST_LOGOUT_REDIRECT_URI` | Fado SSO — chỉ cần khi `AUTH_SSO_LOGIN=1` |
| `ADMIN_EMAILS`, `HR_EMAILS`, `SOLACE_EMAILS` | Vai trò cấp khi đăng nhập lần đầu (email, cách nhau bằng dấu phẩy) |
| `DEV_LOGIN` | `1` = cho chạy `scripts/seed-honors.ts` (bị bỏ qua ở production) |
| `TRUSTED_PROXY_HOPS` | Số proxy tin cậy trước app, để lấy IP thật |
| `APP_TIMEZONE` | Mặc định `Asia/Ho_Chi_Minh` |

## Lệnh hay dùng

`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · `pnpm db:studio`

## Phát hành

Kiểm tra bằng skill `pre-release-check`, đưa lên mạng bằng skill `deploy-coolify` (`https://attendance.fadoai.com`). Container tự chạy migration trước khi khởi động (`docker/entrypoint.sh`).
