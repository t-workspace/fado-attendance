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
 * Biến của các use case sau (S3_*, TELEGRAM_*, CRON_SECRET) thêm vào khi làm task tương ứng.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().url(),
    SESSION_SECRET: z.string().min(32),
    OIDC_ISSUER: z.string().url().default("https://sso.fadoai.com/oidc"),
    OIDC_CLIENT_ID: z.string().min(1),
    OIDC_CLIENT_SECRET: z.string().min(1).optional(),
    OIDC_REDIRECT_URI: z.string().url(),
    OIDC_POST_LOGOUT_REDIRECT_URI: z.string().url(),
    /** Bootstrap vai trò khi đăng nhập lần đầu (không hard-code email trong code). */
    ADMIN_EMAILS: emailList,
    HR_EMAILS: emailList,
    SOLACE_EMAILS: emailList,
    /** "1" = bật đăng nhập thử theo vai trò, CHỈ khi không phải production. */
    DEV_LOGIN: z.enum(["0", "1"]).default("0"),
    /** Số proxy tin cậy phía trước app (Traefik của Coolify) — ADR-010. */
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
    APP_TIMEZONE: z.string().default("Asia/Ho_Chi_Minh"),
    /** Passkey (ADR-003): RP ID là tên miền, Production cố định `attendance.fadoai.com` — đổi là mất mọi Passkey. */
    WEBAUTHN_RP_ID: z.string().min(1),
    /** Origin trang đăng ký/chấm (có https://, không có dấu / cuối). */
    WEBAUTHN_ORIGIN: z.string().url(),
  },
  client: {},
  experimental__runtimeEnv: {},
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
})

export const devLoginEnabled = () => env.NODE_ENV !== "production" && env.DEV_LOGIN === "1"
