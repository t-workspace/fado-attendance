/**
 * Bao SimpleWebAuthn cho Passkey gắn thiết bị (ADR-003, SYSTEM_DESIGN §1.2 `lib/webauthn`).
 * Hàm thuần — cấu hình RP truyền vào (đọc từ env ở action) để test được không cần database / env.
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server"
import { isoBase64URL } from "@simplewebauthn/server/helpers"
import { AppError } from "@/lib/errors"

/** BR-004 (A-40): challenge hết hạn sau 60 giây. */
export const CHALLENGE_TTL_MS = 60_000
export const RP_NAME = "Fado Attendance"

export type RpConfig = { rpID: string; origin: string }

export type RegisteredCredential = {
  credentialId: Uint8Array<ArrayBuffer>
  publicKey: Uint8Array<ArrayBuffer>
  counter: number
  transports: string[]
  /** Passkey đồng bộ được qua iCloud / Google (multi-device) — ADR-011 */
  backupEligible: boolean
  backupState: boolean
}

const verifyFailed = () => new AppError("PASSKEY_VERIFY_FAILED", "Xác thực thất bại, vui lòng thử lại")

/** API-006 — options cho `navigator.credentials.create` (FR-005). */
export function buildRegistrationOptions(
  rp: RpConfig,
  user: { id: string; email: string; fullName: string },
  exclude: { credentialId: Uint8Array<ArrayBuffer>; transports: string[] }[],
): Promise<PublicKeyCredentialCreationOptionsJSON> {
  return generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: rp.rpID,
    userName: user.email,
    userDisplayName: user.fullName,
    userID: new TextEncoder().encode(user.id),
    timeout: CHALLENGE_TTL_MS,
    attestationType: "none",
    // Không cho đăng ký lại đúng Passkey đang dùng / đang chờ duyệt trên máy này
    excludeCredentials: exclude.map((c) => ({ id: isoBase64URL.fromBuffer(c.credentialId), transports: c.transports })),
    authenticatorSelection: {
      // Passkey nằm trên chính điện thoại đang dùng, không đăng ký hộ qua máy khác (quét QR)
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required",
    },
  })
}

/**
 * API-015 — options ký challenge khi chấm (FR-008, FR-009). `allow` gồm mọi Passkey của người này (kể cả đã thu hồi /
 * chờ duyệt) để máy cũ vẫn ký được và server trả đúng lý do "Thiết bị đã bị thu hồi" (AC-012) thay vì lỗi trình duyệt.
 */
export function buildAuthenticationOptions(
  rp: RpConfig,
  allow: { credentialId: Uint8Array<ArrayBuffer>; transports: string[] }[],
): Promise<PublicKeyCredentialRequestOptionsJSON> {
  return generateAuthenticationOptions({
    rpID: rp.rpID,
    timeout: CHALLENGE_TTL_MS,
    userVerification: "required",
    allowCredentials: allow.map((c) => ({ id: isoBase64URL.fromBuffer(c.credentialId), transports: c.transports })),
  })
}

/** API-016 — kiểm chữ ký lần chấm bằng khoá công khai của thiết bị; trả bộ đếm mới. */
export async function verifyAuthentication(
  rp: RpConfig,
  response: AuthenticationResponseJSON,
  expectedChallenge: string,
  credential: { credentialId: Uint8Array<ArrayBuffer>; publicKey: Uint8Array<ArrayBuffer>; counter: number; transports: string[] },
): Promise<{ newCounter: number }> {
  let result: Awaited<ReturnType<typeof verifyAuthenticationResponse>>
  try {
    result = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
      credential: {
        id: isoBase64URL.fromBuffer(credential.credentialId),
        publicKey: credential.publicKey,
        counter: credential.counter,
        transports: credential.transports,
      },
    })
  } catch {
    throw verifyFailed()
  }
  if (!result.verified) throw verifyFailed()
  return { newCounter: result.authenticationInfo.newCounter }
}

/** credential id (base64url) trong phản hồi → bytes để tìm `devices.credential_id`. */
export function credentialIdBytes(rawId: string): Uint8Array<ArrayBuffer> {
  try {
    return new Uint8Array(isoBase64URL.toBuffer(rawId))
  } catch {
    throw verifyFailed()
  }
}

/** Lấy challenge trong clientDataJSON để tìm bản ghi `webauthn_challenges` (chữ ký sẽ kiểm ở `verifyRegistration`). */
export function challengeOf(response: { response: { clientDataJSON: string } }): string {
  try {
    const clientData = JSON.parse(isoBase64URL.toUTF8String(response.response.clientDataJSON)) as { challenge?: unknown }
    if (typeof clientData.challenge !== "string" || !clientData.challenge) throw new Error("no challenge")
    return clientData.challenge
  } catch {
    throw verifyFailed()
  }
}

/** API-007 — kiểm chữ ký đăng ký; lỗi gì cũng trả PASSKEY_VERIFY_FAILED (§5.6). */
export async function verifyRegistration(
  rp: RpConfig,
  response: RegistrationResponseJSON,
  expectedChallenge: string,
): Promise<RegisteredCredential> {
  let result: Awaited<ReturnType<typeof verifyRegistrationResponse>>
  try {
    result = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
    })
  } catch {
    throw verifyFailed()
  }
  if (!result.verified) throw verifyFailed()
  const info = result.registrationInfo
  return {
    credentialId: new Uint8Array(isoBase64URL.toBuffer(info.credential.id)),
    publicKey: new Uint8Array(info.credential.publicKey),
    counter: info.credential.counter,
    transports: info.credential.transports ?? response.response.transports ?? [],
    backupEligible: info.credentialDeviceType === "multiDevice",
    backupState: info.credentialBackedUp,
  }
}
