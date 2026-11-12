import "server-only"
import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"
import { env } from "@/lib/env"

export const SESSION_COOKIE = "session"
export const ID_TOKEN_COOKIE = "id_token"
const SESSION_HOURS = 12
const key = () => new TextEncoder().encode(env.SESSION_SECRET)

const cookieBase = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
  path: "/",
})

export async function createSession(userId: string, idToken?: string) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key())
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, { ...cookieBase(), maxAge: SESSION_HOURS * 3600 })
  if (idToken) jar.set(ID_TOKEN_COOKIE, idToken, { ...cookieBase(), maxAge: SESSION_HOURS * 3600 })
}

export async function readSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key())
    return typeof payload.uid === "string" ? payload.uid : null
  } catch {
    return null
  }
}

export async function destroySession() {
  const jar = await cookies()
  const idToken = jar.get(ID_TOKEN_COOKIE)?.value
  jar.delete(SESSION_COOKIE)
  jar.delete(ID_TOKEN_COOKIE)
  return idToken
}
