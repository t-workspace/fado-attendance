import { NextResponse, type NextRequest } from "next/server"
import { authenticatePassword } from "@/features/auth/password-login"
import { AppError } from "@/lib/errors"
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from "@/lib/session"

const STATUS: Record<string, number> = {
  INVALID_CREDENTIALS: 401, ACCOUNT_LOCKED: 429, ACCOUNT_DISABLED: 403, PASSWORD_LOGIN_DISABLED: 404,
}

/**
 * API-070 — cấp access token cho ứng dụng khác (ADR-018): POST {"email","password"} → {"access_token","token_type":"Bearer",
 * "expires_in":43200}. Dùng ở header `Authorization: Bearer <token>`; sống 12 giờ, không có refresh token — hết hạn thì gọi lại.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null
  try {
    const r = await authenticatePassword({ email: String(body?.email ?? ""), password: String(body?.password ?? "") })
    const accessToken = await signAccessToken({ userId: r.userId, tokenVersion: r.tokenVersion, amr: "pwd" })
    return NextResponse.json(
      { access_token: accessToken, token_type: "Bearer", expires_in: ACCESS_TOKEN_TTL_SECONDS },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (e) {
    if (e instanceof AppError) {
      return NextResponse.json({ ok: false, error: { code: e.code, message: e.message } }, { status: STATUS[e.code] ?? 400 })
    }
    console.error("[auth] token failed", e)
    return NextResponse.json({ ok: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 })
  }
}
