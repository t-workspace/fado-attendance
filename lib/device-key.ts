import "server-only"
import { z } from "zod"

/**
 * FR-021 / BR-019 — khóa thiết bị bổ sung (ADR-011). Trình duyệt tạo khóa ECDSA P-256 `extractable: false` (khóa riêng
 * không rời máy, không đồng bộ iCloud / Google) và gửi khóa công khai JWK khi đăng ký; mỗi lần chấm ký **cùng challenge**
 * với Passkey. Passkey đồng bộ sang máy khác (AC-073) hay xoá dữ liệu trình duyệt (AC-075) → không có khóa → từ chối.
 */

const b64url = (len: number) => z.string().length(len).regex(/^[A-Za-z0-9_-]+$/)

/** JWK khóa công khai P-256: x, y mỗi trục 32 byte = 43 ký tự base64url. Bỏ mọi trường khác (d, key_ops…). */
export const deviceJwkSchema = z
  .object({ kty: z.literal("EC"), crv: z.literal("P-256"), x: b64url(43), y: b64url(43) })
  .transform(({ kty, crv, x, y }) => ({ kty, crv, x, y }))

export type DeviceJwk = z.output<typeof deviceJwkSchema>

/** Chữ ký WebCrypto ECDSA P-256 dạng IEEE P1363 (r‖s, 64 byte = 86 ký tự base64url). */
export const deviceSignatureSchema = b64url(86)

/** Kiểm chữ ký của khóa thiết bị trên chuỗi challenge (UTF-8). Sai định dạng / sai khóa → false. */
export async function verifyDeviceSignature(jwk: unknown, challenge: string, signature: string): Promise<boolean> {
  const key = deviceJwkSchema.safeParse(jwk)
  if (!key.success || !deviceSignatureSchema.safeParse(signature).success) return false
  try {
    const pub = await crypto.subtle.importKey("jwk", { ...key.data, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      Buffer.from(signature, "base64url"),
      new TextEncoder().encode(challenge),
    )
  } catch {
    return false
  }
}
