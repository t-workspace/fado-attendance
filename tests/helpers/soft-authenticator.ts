/**
 * Authenticator giả lập (phần mềm) cho test — tạo phản hồi đăng ký WebAuthn định dạng "none"
 * giống điện thoại thật trả về, để kiểm `verifyRegistration` mà không cần thiết bị.
 */
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto"
import type { RegistrationResponseJSON } from "@simplewebauthn/server"
import { isoBase64URL, isoCBOR } from "@simplewebauthn/server/helpers"

const b64 = (b: Uint8Array) => isoBase64URL.fromBuffer(new Uint8Array(b))

export type SoftAttestationOpts = {
  rpID: string
  origin: string
  challenge: string
  /** Cờ UV (đã xác thực vân tay/FaceID). Mặc định true */
  userVerified?: boolean
  /** Passkey đồng bộ (BE/BS) */
  backedUp?: boolean
  credentialId?: Uint8Array
}

export function softRegistration(o: SoftAttestationOpts): RegistrationResponseJSON {
  const { publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const jwk = publicKey.export({ format: "jwk" })
  const cose = new Map<number, number | Uint8Array>([
    [1, 2], // kty: EC2
    [3, -7], // alg: ES256
    [-1, 1], // crv: P-256
    [-2, new Uint8Array(Buffer.from(jwk.x!, "base64url"))],
    [-3, new Uint8Array(Buffer.from(jwk.y!, "base64url"))],
  ])
  const coseKey = isoCBOR.encode(cose)
  const credId = o.credentialId ?? new Uint8Array(randomBytes(32))

  let flags = 0x01 | 0x40 // UP + AT
  if (o.userVerified !== false) flags |= 0x04
  if (o.backedUp) flags |= 0x08 | 0x10
  const credIdLen = Buffer.alloc(2)
  credIdLen.writeUInt16BE(credId.length)
  const authData = Buffer.concat([
    createHash("sha256").update(o.rpID).digest(),
    Buffer.from([flags]),
    Buffer.alloc(4), // signCount = 0
    Buffer.alloc(16), // aaguid
    credIdLen,
    Buffer.from(credId),
    Buffer.from(coseKey),
  ])
  const attestationObject = isoCBOR.encode(
    new Map<string, string | Map<string, string> | Uint8Array>([
      ["fmt", "none"],
      ["attStmt", new Map<string, string>()],
      ["authData", new Uint8Array(authData)],
    ]),
  )
  const clientDataJSON = Buffer.from(
    JSON.stringify({ type: "webauthn.create", challenge: o.challenge, origin: o.origin, crossOrigin: false }),
  )
  return {
    id: b64(credId),
    rawId: b64(credId),
    type: "public-key",
    response: {
      clientDataJSON: b64(clientDataJSON),
      attestationObject: b64(attestationObject),
      transports: ["internal"],
    },
    authenticatorAttachment: "platform",
    clientExtensionResults: {},
  }
}
