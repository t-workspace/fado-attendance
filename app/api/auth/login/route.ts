import { NextResponse, type NextRequest } from "next/server"
import { env, ssoLoginEnabled } from "@/lib/env"
import { OIDC_TMP_COOKIE, pkce, randomToken, safeReturnTo } from "@/lib/oidc"

/** API-001 — bắt đầu đăng nhập Fado SSO (Authorization Code + PKCE, BFF). Phase demo (AUTH_SSO_LOGIN=0): về /login báo chưa mở (ADR-018). */
export async function GET(request: NextRequest) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"))
  if (!ssoLoginEnabled()) {
    return NextResponse.redirect(new URL(`/login?error=sso_disabled&returnTo=${encodeURIComponent(returnTo)}`, request.url))
  }
  const { verifier, challenge } = pkce()
  const state = randomToken()
  const nonce = randomToken()

  const url = new URL(`${env.OIDC_ISSUER}/authorize`)
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env.OIDC_CLIENT_ID!,
    redirect_uri: env.OIDC_REDIRECT_URI!,
    scope: "openid profile email",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    nonce,
  }).toString()

  const res = NextResponse.redirect(url)
  res.cookies.set(OIDC_TMP_COOKIE, JSON.stringify({ verifier, state, nonce, returnTo }), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/api/auth",
    maxAge: 600,
  })
  return res
}
