/** M15 — đăng nhập email + mật khẩu (FR-054, BR-039; ADR-018): băm mật khẩu, quy tắc mật khẩu, access token 12 giờ. Hàm thuần. */
import { SignJWT } from "jose"
import { describe, expect, it } from "vitest"
import { hashPassword, passwordError, verifyPassword } from "@/lib/password"
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken, verifyAccessToken } from "@/lib/session"

const hasSecret = (process.env.SESSION_SECRET ?? "").length >= 32

describe("BR-039 mật khẩu", () => {
  it("băm scrypt có salt: cùng mật khẩu ra hai chuỗi khác nhau, kiểm đúng / sai", async () => {
    const a = await hashPassword("Demo2026x")
    const b = await hashPassword("Demo2026x")
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$/)
    expect(a).not.toBe(b)
    expect(await verifyPassword("Demo2026x", a)).toBe(true)
    expect(await verifyPassword("demo2026x", a)).toBe(false)
    expect(await verifyPassword("Demo2026x", null)).toBe(false)
    expect(await verifyPassword("Demo2026x", "bcrypt$xx")).toBe(false)
  })
  it("tối thiểu 8 ký tự, có cả chữ và số", () => {
    expect(passwordError("abc123")).toMatch(/8 ký tự/)
    expect(passwordError("abcdefgh")).toMatch(/chữ và số/)
    expect(passwordError("12345678")).toMatch(/chữ và số/)
    expect(passwordError("Fado2026")).toBeNull()
  })
})

describe.skipIf(!hasSecret)("ADR-018 access token 12 giờ, không refresh token", () => {
  it("AC-152 token hợp lệ mang user id, phiên bản token, cách đăng nhập; sống đúng 12 giờ", async () => {
    const token = await signAccessToken({ userId: "u-1", tokenVersion: 3, amr: "pwd" })
    expect(await verifyAccessToken(token)).toEqual({ userId: "u-1", tokenVersion: 3, amr: "pwd" })
    const [, payload] = token.split(".")
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString())
    expect(claims.exp - claims.iat).toBe(ACCESS_TOKEN_TTL_SECONDS)
    expect(ACCESS_TOKEN_TTL_SECONDS).toBe(43_200)
  })
  it("AC-153 token hết hạn, sửa chữ ký hoặc ký bằng khoá khác → bị từ chối", async () => {
    const token = await signAccessToken({ userId: "u-1", tokenVersion: 0, amr: "pwd" })
    expect(await verifyAccessToken(token.slice(0, -2) + (token.endsWith("A") ? "BB" : "AA"))).toBeNull()
    const key = new TextEncoder().encode(process.env.SESSION_SECRET)
    const expired = await new SignJWT({ ver: 0, typ: "access" })
      .setProtectedHeader({ alg: "HS256" }).setSubject("u-1").setIssuer("fado-attendance").setAudience("fado-attendance")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 13 * 3600).setExpirationTime(Math.floor(Date.now() / 1000) - 3600).sign(key)
    expect(await verifyAccessToken(expired)).toBeNull()
    const other = await new SignJWT({ ver: 0, typ: "access" })
      .setProtectedHeader({ alg: "HS256" }).setSubject("u-1").setIssuer("fado-attendance").setAudience("fado-attendance")
      .setIssuedAt().setExpirationTime("12h").sign(new TextEncoder().encode("x".repeat(40)))
    expect(await verifyAccessToken(other)).toBeNull()
  })
})
