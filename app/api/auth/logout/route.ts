import { NextResponse, type NextRequest } from "next/server"
import { env, ssoLoginEnabled } from "@/lib/env"
import { destroySession } from "@/lib/session"

/**
 * API-001 — đăng xuất: xoá cookie access token. Không có refresh token (ADR-018) nên không còn gì để thu hồi; muốn chặn token đã
 * phát cho ứng dụng khác thì đổi mật khẩu / Admin khoá (tăng token_version). Đăng nhập bằng SSO → kết thúc phiên ở Fado SSO.
 */
export async function GET(request: NextRequest) {
  const idToken = await destroySession()
  if (!idToken || !ssoLoginEnabled()) return NextResponse.redirect(new URL("/login", request.url))
  const url = new URL(`${env.OIDC_ISSUER}/session/end`)
  url.search = new URLSearchParams({
    id_token_hint: idToken,
    client_id: env.OIDC_CLIENT_ID!,
    post_logout_redirect_uri: env.OIDC_POST_LOGOUT_REDIRECT_URI ?? new URL("/login", request.url).toString(),
  }).toString()
  return NextResponse.redirect(url)
}
