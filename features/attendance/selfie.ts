import "server-only"
import { randomUUID } from "node:crypto"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import { deleteSelfieObject, listSelfieObjects, putSelfieObject, selfieUrl } from "@/lib/storage"
import type { Tx } from "@/lib/transaction"

/**
 * FR-022 / BR-020 — ảnh selfie lúc chấm vào và chấm ra (M12-05). Client nén ~200 KB (JPEG); server kiểm loại + kích thước rồi
 * upload **trước** transaction (§4.8). Khoá object ngẫu nhiên, không chứa tên / mã người (dữ liệu cá nhân — §6).
 */

export const SELFIE_MAX_BYTES = 400 * 1024
const SELFIE_MIN_BYTES = 2 * 1024

/** Ảnh gửi lên (base64 không có tiền tố data:) → bytes JPEG hợp lệ, hoặc VALIDATION_ERROR. */
export function decodeSelfie(base64: string): Uint8Array {
  const bytes = new Uint8Array(Buffer.from(base64, "base64"))
  if (bytes.byteLength > SELFIE_MAX_BYTES) throw new AppError("VALIDATION_ERROR", "Ảnh quá lớn — vui lòng chụp lại")
  if (bytes.byteLength < SELFIE_MIN_BYTES) throw new AppError("VALIDATION_ERROR", "Ảnh không hợp lệ — vui lòng chụp lại")
  // JPEG bắt đầu bằng FF D8 FF (không tin loại do trình duyệt khai)
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new AppError("VALIDATION_ERROR", "Ảnh phải là JPEG — vui lòng chụp lại")
  return bytes
}

export const MSG_SELFIE_EXPIRED = "Ảnh đã hết hạn lưu"

/**
 * API-023 getSelfieUrl — URL xem ảnh 5 phút (FR-023). Quyền HR kiểm ở server action (PER-009). Ảnh quá 60 ngày hoặc đã
 * xoá → SELFIE_EXPIRED "Ảnh đã hết hạn lưu" (AC-080); lần chấm không có ảnh → NOT_FOUND.
 */
export async function selfieUrlForEvent(client: Tx | typeof db, eventId: string, now = new Date()): Promise<string> {
  const s = await client.selfie.findUnique({ where: { attendanceEventId: eventId }, select: { objectKey: true, expiresAt: true, deletedAt: true } })
  if (!s) throw new AppError("NOT_FOUND", "Lần chấm này không có ảnh")
  if (s.deletedAt || s.expiresAt <= now) throw new AppError("SELFIE_EXPIRED", MSG_SELFIE_EXPIRED)
  return selfieUrl(s.objectKey, 300)
}

/** Upload lên storage; trả khoá object để transaction chấm gắn vào lần chấm vào (bảng `selfies`). */
export async function uploadSelfie(bytes: Uint8Array, now = new Date()) {
  const key = `selfies/${now.toISOString().slice(0, 7)}/${randomUUID()}.jpg`
  await putSelfieObject(key, bytes)
  return { key, sizeBytes: bytes.byteLength }
}

/** Object mới upload chưa kịp có dòng `selfies` (đang trong transaction) — chỉ coi là mồ côi khi cũ hơn mốc này. */
const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000
const BATCH = 500

/**
 * API-024 (cron hằng ngày, ADR-012) — BR-020: xoá object ảnh quá 60 ngày và đặt `deleted_at`; dọn object mồ côi (upload
 * xong nhưng transaction chấm lỗi) cũ hơn 24 giờ. Xoá storage trước, rồi mới đánh dấu — lỗi giữa chừng thì lần sau làm lại.
 */
export async function purgeSelfies(client: Tx | typeof db, now = new Date(), opts: { onlyKeys?: string[] } = {}) {
  // `onlyKeys` (dùng trong test): chỉ xoá đúng các object này, không đụng ảnh thật và không dọn mồ côi trên storage dùng chung
  const expired = await client.selfie.findMany({
    where: { deletedAt: null, expiresAt: { lte: now }, ...(opts.onlyKeys ? { objectKey: { in: opts.onlyKeys } } : {}) },
    select: { id: true, objectKey: true },
    take: BATCH,
  })
  let deleted = 0
  for (const s of expired) {
    await deleteSelfieObject(s.objectKey)
    await client.selfie.update({ where: { id: s.id }, data: { deletedAt: now } })
    deleted++
  }

  if (opts.onlyKeys) return { deleted, orphans: 0 }

  const objects = (await listSelfieObjects("selfies/", 5_000)).filter(
    (o) => o.lastModified && now.getTime() - o.lastModified.getTime() > ORPHAN_AGE_MS,
  )
  let orphans = 0
  for (let i = 0; i < objects.length; i += BATCH) {
    const keys = objects.slice(i, i + BATCH).map((o) => o.key)
    const known = new Set((await client.selfie.findMany({ where: { objectKey: { in: keys } }, select: { objectKey: true } })).map((r) => r.objectKey))
    for (const key of keys) {
      if (known.has(key)) continue
      await deleteSelfieObject(key)
      orphans++
    }
  }
  return { deleted, orphans }
}
