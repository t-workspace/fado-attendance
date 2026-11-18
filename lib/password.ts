import "server-only"
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto"

/**
 * ADR-018 — băm mật khẩu bằng scrypt (có sẵn trong Node, không thêm thư viện). Định dạng lưu: `scrypt$N$r$p$salt$hash`
 * (salt, hash base64url) — đổi tham số sau này vẫn kiểm được mật khẩu cũ. CHECK `users_password_hash_check` trong migration.
 */
const N = 16_384
const R = 8
const P = 1
const KEYLEN = 64

const derive = (password: string, salt: Buffer, opts: ScryptOptions, keylen = KEYLEN) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, keylen, { ...opts, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? reject(e) : resolve(k))))

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, { N, r: R, p: P })
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false
  const [alg, n, r, p, salt, hash] = stored.split("$")
  if (alg !== "scrypt" || !n || !r || !p || !salt || !hash) return false
  const expected = Buffer.from(hash, "base64url")
  const key = await derive(password, Buffer.from(salt, "base64url"), { N: Number(n), r: Number(r), p: Number(p) }, expected.length)
  return key.length === expected.length && timingSafeEqual(key, expected)
}

/** Hash giả để so sánh khi email không tồn tại — thời gian trả lời như nhau, không lộ email nào có tài khoản. */
let dummy: Promise<string> | null = null
export const dummyHash = () => (dummy ??= hashPassword(randomBytes(12).toString("base64url")))

/** BR-039 — mật khẩu tối thiểu 8 ký tự, có chữ và số. `null` = hợp lệ. */
export function passwordError(password: string): string | null {
  if (password.length < 8) return "Mật khẩu tối thiểu 8 ký tự"
  if (password.length > 128) return "Mật khẩu tối đa 128 ký tự"
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Mật khẩu cần có cả chữ và số"
  return null
}
