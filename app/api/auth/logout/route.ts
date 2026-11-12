import { NextResponse, type NextRequest } from "next/server"
import { env } from "@/lib/env"
import { destroySession } from "@/lib/session"

/** API-001 — đăng xuất: xoá phiên, rồi kết thúc phiên ở Fado SSO (nếu đăng nhập bằng SSO). */
export async function GET(request: NextRequest) {
  const idToken = await destroySession()
  if (!idToken) return NextResponse.redirect(new URL("/login", request.url))
  const url = new URL(`${env.OIDC_ISSUER}/session/end`)
  url.search = new URLSearchParams({
    id_token_hint: idToken,
    client_id: env.OIDC_CLIENT_ID,
    post_logout_redirect_uri: env.OIDC_POST_LOGOUT_REDIRECT_URI,
  }).toString()
  return NextResponse.redirect(url)
}
