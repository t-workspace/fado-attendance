import "server-only"
import { SignJWT, jwtVerify } from "jose"
import { cookies, headers } from "next/headers"
import { env } from "@/lib/env"

/**
 * ADR-018 — access token JWT (HS256, `SESSION_SECRET`) sống 12 giờ, không có refresh token: hết hạn thì đăng nhập lại.
 * Trình duyệt / PWA: cookie httpOnly `session`. Ứng dụng khác gọi API: header `Authorization: Bearer <token>` (API-070).
 * Claim: `sub` = user id, `ver` = `users.token_version` (đổi mật khẩu / khoá tài khoản → tăng → token cũ bị từ chối ngay),
 * `amr` = cách đăng nhập (`pwd` | `sso`). Quyền KHÔNG nằm trong token — đọc lại từ database mỗi request (đổi vai trò có hiệu lực ngay).
 */
export const SESSION_COOKIE = "session"
export const ID_TOKEN_COOKIE = "id_token"
export const ACCESS_TOKEN_HOURS = 12
export const ACCESS_TOKEN_TTL_SECONDS = ACCESS_TOKEN_HOURS * 3600
const ISSUER = "fado-attendance"
const AUDIENCE = "fado-attendance"
const key = () => new TextEncoder().encode(env.SESSION_SECRET)

export type AuthMethod = "pwd" | "sso"
export type AccessClaims = { userId: string; tokenVersion: number; amr: AuthMethod }

const cookieBase = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
  path: "/",
})

/** Ký access token 12 giờ. */
export async function signAccessToken(input: { userId: string; tokenVersion: number; amr: AuthMethod }) {
  return new SignJWT({ ver: input.tokenVersion, amr: input.amr, typ: "access" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(input.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_HOURS}h`)
    .sign(key())
}

export async function verifyAccessToken(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"] })
    if (payload.typ !== "access" || typeof payload.sub !== "string" || typeof payload.ver !== "number") return null
    return { userId: payload.sub, tokenVersion: payload.ver, amr: payload.amr === "sso" ? "sso" : "pwd" }
  } catch {
    return null
  }
}

/** Đăng nhập trên trình duyệt: ghi cookie access token (và id_token SSO để đăng xuất khỏi Fado SSO). */
export async function createSession(input: { userId: string; tokenVersion: number; amr: AuthMethod; idToken?: string }) {
  const token = await signAccessToken(input)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, { ...cookieBase(), maxAge: ACCESS_TOKEN_TTL_SECONDS })
  if (input.idToken) jar.set(ID_TOKEN_COOKIE, input.idToken, { ...cookieBase(), maxAge: ACCESS_TOKEN_TTL_SECONDS })
  return token
}

/** Token của request hiện tại: `Authorization: Bearer …` trước, rồi cookie. */
export async function readAccessClaims(): Promise<AccessClaims | null> {
  const auth = (await headers()).get("authorization")
  const bearer = auth?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim()
  const token = bearer || (await cookies()).get(SESSION_COOKIE)?.value
  return token ? verifyAccessToken(token) : null
}

export async function destroySession() {
  const jar = await cookies()
  const idToken = jar.get(ID_TOKEN_COOKIE)?.value
  jar.delete(SESSION_COOKIE)
  jar.delete(ID_TOKEN_COOKIE)
  return idToken
}
