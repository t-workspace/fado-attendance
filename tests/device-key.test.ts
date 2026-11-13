/** M6-02 FR-021 / BR-019 — kiểm chữ ký khóa thiết bị bổ sung (ECDSA P-256, IEEE P1363) như trình duyệt tạo. */
import { describe, expect, it } from "vitest"
import { deviceJwkSchema, verifyDeviceSignature } from "@/lib/device-key"

async function newKey() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])
  const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", pair.publicKey)
  const sign = async (msg: string) =>
    Buffer.from(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, new TextEncoder().encode(msg))).toString("base64url")
  return { jwk: { kty, crv, x, y }, sign }
}

describe("verifyDeviceSignature", () => {
  it("khóa riêng không xuất ra được (extractable: false) — chỉ khóa công khai rời máy", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])
    await expect(crypto.subtle.exportKey("jwk", pair.privateKey)).rejects.toThrow()
  })

  it("AC-074 ký đúng challenge bằng khóa đã đăng ký → hợp lệ", async () => {
    const k = await newKey()
    expect(await verifyDeviceSignature(k.jwk, "challenge-abc", await k.sign("challenge-abc"))).toBe(true)
  })

  it("AC-073 chữ ký của máy khác / challenge khác / sai định dạng → không hợp lệ", async () => {
    const a = await newKey()
    const b = await newKey()
    expect(await verifyDeviceSignature(a.jwk, "c1", await b.sign("c1"))).toBe(false)
    expect(await verifyDeviceSignature(a.jwk, "c2", await a.sign("c1"))).toBe(false)
    expect(await verifyDeviceSignature(a.jwk, "c1", "khong-phai-chu-ky")).toBe(false)
    expect(await verifyDeviceSignature({ kty: "RSA" }, "c1", await a.sign("c1"))).toBe(false)
    expect(await verifyDeviceSignature(null, "c1", await a.sign("c1"))).toBe(false)
  })

  it("JWK chỉ giữ kty, crv, x, y (bỏ khóa riêng `d` nếu client lỡ gửi)", async () => {
    const k = await newKey()
    expect(deviceJwkSchema.parse({ ...k.jwk, d: "x".repeat(43), key_ops: ["sign"] })).toEqual(k.jwk)
    expect(deviceJwkSchema.safeParse({ ...k.jwk, crv: "P-384" }).success).toBe(false)
  })
})
