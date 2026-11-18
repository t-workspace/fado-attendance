import "server-only"
import crypto from "crypto"
import { createRemoteJWKSet, jwtVerify } from "jose"
import { env } from "@/lib/env"

export const OIDC_TMP_COOKIE = "oidc_tmp"

export function pkce() {
  const verifier = crypto.randomBytes(64).toString("base64url")
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url")
  return { verifier, challenge }
}

export const randomToken = () => crypto.randomBytes(32).toString("hex")

/** Chỉ chấp nhận đường dẫn tương đối trong app (chống open redirect). */
export function safeReturnTo(v: string | null | undefined) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/"
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null
export async function verifyIdToken(idToken: string, nonce: string) {
  jwks ??= createRemoteJWKSet(new URL(`${env.OIDC_ISSUER}/jwks.json`))
  const { payload } = await jwtVerify(idToken, jwks, { issuer: env.OIDC_ISSUER, audience: env.OIDC_CLIENT_ID! })
  if (payload.nonce !== nonce) throw new Error("nonce mismatch")
  return payload as typeof payload & { email?: string; name?: string }
}

export async function exchangeCode(code: string, verifier: string) {
  const res = await fetch(`${env.OIDC_ISSUER}/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + Buffer.from(`${env.OIDC_CLIENT_ID}:${env.OIDC_CLIENT_SECRET ?? ""}`).toString("base64"),
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: env.OIDC_REDIRECT_URI!,
      code_verifier: verifier,
    }),
  })
  if (!res.ok) throw new Error(`token endpoint ${res.status}`)
  return (await res.json()) as { id_token: string; access_token: string }
}
