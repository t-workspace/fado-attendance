import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

const emailList = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  )

/**
 * Mọi biến môi trường khai báo ở đây (SYSTEM_DESIGN.md §1.4). Thiếu biến bắt buộc → build/khởi động báo lỗi.
 * Biến của các use case sau (TELEGRAM_*) thêm vào khi làm task tương ứng.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().url(),
    /** Kết nối trực tiếp cho Prisma CLI (prisma.config.ts) — chỉ cần khi DATABASE_URL đi qua pooler (Neon dev). */
    DIRECT_URL: z.string().url().optional(),
    SESSION_SECRET: z.string().min(32),
    /**
     * ADR-018 — cách đăng nhập. Phase demo: "1" = form email + mật khẩu; Phase chính thức: "0" (chỉ Fado SSO).
     * AUTH_SSO_LOGIN "0" = nút Fado SSO vẫn hiện nhưng báo "chưa mở ở bản demo"; "1" = đăng nhập SSO thật (cần OIDC_*).
     */
    AUTH_PASSWORD_LOGIN: z.enum(["0", "1"]).default("1"),
    AUTH_SSO_LOGIN: z.enum(["0", "1"]).default("0"),
    OIDC_ISSUER: z.string().url().default("https://sso.fadoai.com/oidc"),
    /** Bắt buộc khi AUTH_SSO_LOGIN="1" (`ssoLoginEnabled()` kiểm) */
    OIDC_CLIENT_ID: z.string().min(1).optional(),
    OIDC_CLIENT_SECRET: z.string().min(1).optional(),
    OIDC_REDIRECT_URI: z.string().url().optional(),
    OIDC_POST_LOGOUT_REDIRECT_URI: z.string().url().optional(),
    /** Mật khẩu ban đầu cho tài khoản do `pnpm db:seed` tạo (chỉ môi trường demo; không ghi vào code / docs) */
    SEED_DEFAULT_PASSWORD: z.string().min(8).optional(),
    /** Bootstrap vai trò khi đăng nhập lần đầu (không hard-code email trong code). */
    ADMIN_EMAILS: emailList,
    HR_EMAILS: emailList,
    SOLACE_EMAILS: emailList,
    /** "1" = cho phép script dữ liệu minh hoạ (scripts/seed-honors.ts), CHỈ khi không phải production. */
    DEV_LOGIN: z.enum(["0", "1"]).default("0"),
    /** Số proxy tin cậy phía trước app (Traefik của Coolify) — ADR-010. */
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
    APP_TIMEZONE: z.string().default("Asia/Ho_Chi_Minh"),
    /** Passkey (ADR-003): RP ID là tên miền, Production cố định `attendance.fadoai.com` — đổi là mất mọi Passkey. */
    WEBAUTHN_RP_ID: z.string().min(1),
    /** Origin trang đăng ký/chấm (có https://, không có dấu / cuối). */
    WEBAUTHN_ORIGIN: z.string().url(),
    /**
     * BR-019 / ADR-011 — "1" = mỗi lần chấm bằng Passkey phải kèm chữ ký khóa thiết bị hợp lệ. Mặc định "0": thiết bị đăng
     * ký trước M6-02 chưa có khóa; bật khi mọi người đã đăng ký lại (Phase 2).
     */
    REQUIRE_DEVICE_KEY: z.enum(["0", "1"]).default("0"),
    /**
     * Storage ảnh selfie (FR-022, BR-020) — S3 / RustFS nội bộ. Thiếu một trong các biến → tắt selfie (chấm không mở camera).
     * Bản thật: khóa riêng cho app, bucket riêng tư (không public).
     */
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().default("us-east-1"),
    S3_BUCKET_SELFIE: z.string().min(3).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    /** Bearer cho tác vụ theo lịch POST /api/cron/purge-selfies (API-024, ADR-012). */
    CRON_SECRET: z.string().min(32).optional(),
  },
  client: {},
  experimental__runtimeEnv: {},
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
})

export const devLoginEnabled = () => env.NODE_ENV !== "production" && env.DEV_LOGIN === "1"

/** ADR-018 — form email + mật khẩu (Phase demo) */
export const passwordLoginEnabled = () => env.AUTH_PASSWORD_LOGIN === "1"
/** Đăng nhập Fado SSO thật (Phase chính thức) — cần đủ cấu hình OIDC */
export const ssoLoginEnabled = () =>
  env.AUTH_SSO_LOGIN === "1" && !!(env.OIDC_CLIENT_ID && env.OIDC_REDIRECT_URI && env.OIDC_CLIENT_SECRET)

/** FR-022 — selfie bật khi đã cấu hình đủ storage. */
export const selfieEnabled = () =>
  !!(env.S3_ENDPOINT && env.S3_BUCKET_SELFIE && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)
