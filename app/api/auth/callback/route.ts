import { NextResponse, type NextRequest } from "next/server"
import { upsertSsoUser } from "@/lib/auth"
import { ssoLoginEnabled } from "@/lib/env"
import { OIDC_TMP_COOKIE, exchangeCode, safeReturnTo, verifyIdToken } from "@/lib/oidc"
import { createSession } from "@/lib/session"

/** API-001 — Fado SSO gọi lại; URL phải trùng OIDC_REDIRECT_URI đã đăng ký. */
export async function GET(request: NextRequest) {
  if (!ssoLoginEnabled()) return NextResponse.redirect(new URL("/login?error=sso_disabled", request.url))
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${reason}`, request.url))
    res.cookies.delete({ name: OIDC_TMP_COOKIE, path: "/api/auth" })
    return res
  }

  const raw = request.cookies.get(OIDC_TMP_COOKIE)?.value
  const code = request.nextUrl.searchParams.get("code")
  const state = request.nextUrl.searchParams.get("state")
  if (!raw || !code || !state) return fail("state_mismatch")

  let tmp: { verifier: string; state: string; nonce: string; returnTo: string }
  try {
    tmp = JSON.parse(raw)
  } catch {
    return fail("state_mismatch")
  }
  if (tmp.state !== state) return fail("state_mismatch")

  try {
    const tokens = await exchangeCode(code, tmp.verifier)
    const claims = await verifyIdToken(tokens.id_token, tmp.nonce)
    if (!claims.sub || !claims.email) return fail("missing_claims")
    const user = await upsertSsoUser({ sub: claims.sub, email: claims.email, name: claims.name })
    if (user.disabledAt) return fail("account_disabled")
    await createSession({ userId: user.id, tokenVersion: user.tokenVersion, amr: "sso", idToken: tokens.id_token })
  } catch (e) {
    console.error("[auth] callback failed", e instanceof Error ? e.message : e)
    return fail("sso_failed")
  }

  const res = NextResponse.redirect(new URL(safeReturnTo(tmp.returnTo), request.url))
  res.cookies.delete({ name: OIDC_TMP_COOKIE, path: "/api/auth" })
  return res
}
