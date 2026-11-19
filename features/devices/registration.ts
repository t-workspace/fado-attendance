import "server-only"
import { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { withTransaction } from "@/lib/transaction"
import { CHALLENGE_TTL_MS, type RegisteredCredential } from "@/lib/webauthn"

/** API-006 — lưu challenge REGISTER; hạn tính theo giờ database (cùng đồng hồ với lúc tiêu ở API-007). BR-004. */
export async function saveRegistrationChallenge(userId: string, challenge: string) {
  await db.$executeRaw`
    INSERT INTO webauthn_challenges (id, user_id, purpose, challenge, expires_at)
    VALUES (gen_random_uuid(), ${userId}::uuid, 'REGISTER', ${challenge}, now() + ${CHALLENGE_TTL_MS} * interval '1 millisecond')`
}

/** Passkey đang dùng / chờ duyệt của người này — để trình duyệt không tạo trùng (excludeCredentials). */
export function liveCredentialsOf(userId: string) {
  return db.device.findMany({
    where: { userId, status: { in: ["PENDING", "ACTIVE"] } },
    select: { credentialId: true, transports: true },
  })
}

/**
 * API-007 — SYSTEM_DESIGN §4.8 "Đăng ký thiết bị" (READ COMMITTED):
 * tiêu challenge (cập nhật có điều kiện, BR-004) → hủy thiết bị PENDING cũ (UC-002 E4) → tạo PENDING mới.
 * Chữ ký đã kiểm ở `verifyRegistration` trước khi gọi. Trùng unique (P2002) để action đổi thành CONFLICT.
 */
export const MSG_DEVICE_SHARED = "Máy này đang đăng ký cho người khác. Mỗi điện thoại chỉ dùng cho một người — hãy dùng điện thoại của bạn."

/** Khóa thiết bị (JWK công khai) của trình duyệt này đã gắn với người khác (còn Chờ duyệt / Đang dùng)? */
function deviceKeyOf(x: string, y: string) {
  return [{ devicePublicKey: { path: ["x"], equals: x } }, { devicePublicKey: { path: ["y"], equals: y } }]
}

export function saveRegisteredDevice(input: {
  userId: string
  challenge: string
  label: string
  credential: RegisteredCredential
  userAgent: string | null
  /** FR-021 — khóa công khai của khóa thiết bị bổ sung (đã kiểm định dạng) */
  deviceKey?: { kty: string; crv: string; x: string; y: string } | null
}) {
  const { userId, challenge, label, credential: c, userAgent, deviceKey } = input
  return withTransaction(async (tx) => {
    const consumed = await tx.$executeRaw`
      UPDATE webauthn_challenges SET used_at = now()
      WHERE challenge = ${challenge} AND user_id = ${userId}::uuid AND purpose = 'REGISTER'
        AND used_at IS NULL AND expires_at > now()`
    if (consumed !== 1) throw new AppError("CHALLENGE_EXPIRED", "Xác thực thất bại, vui lòng thử lại")

    // Hai người không dùng chung một điện thoại (trình duyệt): khóa thiết bị đã gắn với người khác → từ chối (rollback cả challenge)
    if (deviceKey) {
      const taken = await tx.device.findFirst({
        where: { userId: { not: userId }, status: { in: ["PENDING", "ACTIVE"] }, AND: deviceKeyOf(deviceKey.x, deviceKey.y) },
        select: { id: true },
      })
      if (taken) throw new AppError("DEVICE_SHARED", MSG_DEVICE_SHARED)
    }

    await tx.device.updateMany({
      where: { userId, status: "PENDING" },
      data: { status: "REJECTED", reviewedAt: new Date(), reviewNote: "Thay bằng thiết bị mới" },
    })
    return tx.device.create({
      data: {
        userId,
        label,
        credentialId: c.credentialId,
        credentialPublicKey: c.publicKey,
        signCount: BigInt(c.counter),
        transports: c.transports,
        backupEligible: c.backupEligible,
        backupState: c.backupState,
        userAgent,
        ...(deviceKey ? { devicePublicKey: deviceKey } : {}),
      },
      select: { id: true, status: true },
    })
  })
}
