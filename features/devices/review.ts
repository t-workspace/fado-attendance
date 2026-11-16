import "server-only"
import { isOnboarded } from "@/features/identity/employees"
import { writeAudit } from "@/lib/audit"
import { AppError } from "@/lib/errors"
import { assertNotSelf } from "@/lib/rbac"
import type { Tx } from "@/lib/transaction"

/**
 * MOD-01 — HR duyệt / từ chối / thu hồi thiết bị (FR-006) và ngoại lệ thiết bị (FR-007).
 * Mỗi hàm chạy trong transaction do action mở (`withTransaction`), test chạy trong transaction rollback.
 * Chặn tự thao tác (BR-001) trước mọi ghi; database chặn lần nữa bằng CHECK.
 */

type Actor = { id: string }

const invalidState = (msg: string) => new AppError("INVALID_STATE", msg)
const notFound = () => new AppError("NOT_FOUND", "Không tìm thấy thiết bị")

async function loadDevice(tx: Tx, actor: Actor, deviceId: string) {
  const device = await tx.device.findUnique({ where: { id: deviceId }, select: { id: true, userId: true, status: true, label: true } })
  if (!device) throw notFound()
  assertNotSelf(actor, device.userId)
  return device
}

/**
 * API-009 — PENDING → ACTIVE (cập nhật có điều kiện); thiết bị ACTIVE khác của người đó → REVOKED trước (BR-002, §4.8).
 * AC-011, AC-012, AC-013.
 */
export async function approveDevice(tx: Tx, actor: Actor, deviceId: string) {
  const device = await loadDevice(tx, actor, deviceId)
  if (device.status !== "PENDING") throw invalidState("Thiết bị không còn ở trạng thái Chờ duyệt, vui lòng tải lại trang")
  // BR-035 — chưa onboarding thì chưa duyệt (người đăng ký trước khi có onboarding đã được đánh dấu khi migration)
  if (!(await isOnboarded(tx, device.userId))) throw new AppError("NOT_ONBOARDED", "Nhân viên này chưa hoàn tất onboarding — cập nhật ở mục Nhân viên trước khi duyệt")
  const now = new Date()

  const olds = await tx.device.findMany({ where: { userId: device.userId, status: "ACTIVE" }, select: { id: true } })
  if (olds.length) {
    await tx.device.updateMany({
      where: { id: { in: olds.map((o) => o.id) }, status: "ACTIVE" },
      data: { status: "REVOKED", reviewedById: actor.id, reviewedAt: now, reviewNote: "Thay bằng thiết bị mới" },
    })
  }
  const { count } = await tx.device.updateMany({
    where: { id: deviceId, status: "PENDING" },
    data: { status: "ACTIVE", reviewedById: actor.id, reviewedAt: now, reviewNote: null },
  })
  if (count !== 1) throw invalidState("Thiết bị không còn ở trạng thái Chờ duyệt, vui lòng tải lại trang")

  for (const o of olds) {
    await writeAudit(tx, {
      actorId: actor.id, action: "device.revoke", targetType: "device", targetId: o.id,
      before: { status: "ACTIVE" }, after: { status: "REVOKED" }, reason: "Thay bằng thiết bị mới",
    })
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "device.approve", targetType: "device", targetId: deviceId,
    before: { status: "PENDING" }, after: { status: "ACTIVE", userId: device.userId },
  })
  return { status: "ACTIVE" as const, revokedIds: olds.map((o) => o.id) }
}

/** API-010 — PENDING → REJECTED, lý do bắt buộc (UC-002 A1). */
export async function rejectDevice(tx: Tx, actor: Actor, deviceId: string, note: string) {
  const reason = note.trim()
  if (!reason) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do từ chối")
  await loadDevice(tx, actor, deviceId)
  const { count } = await tx.device.updateMany({
    where: { id: deviceId, status: "PENDING" },
    data: { status: "REJECTED", reviewedById: actor.id, reviewedAt: new Date(), reviewNote: reason },
  })
  if (count !== 1) throw invalidState("Thiết bị không còn ở trạng thái Chờ duyệt, vui lòng tải lại trang")
  await writeAudit(tx, {
    actorId: actor.id, action: "device.reject", targetType: "device", targetId: deviceId,
    before: { status: "PENDING" }, after: { status: "REJECTED" }, reason,
  })
  return { status: "REJECTED" as const }
}

/** API-011 — ACTIVE → REVOKED (mất máy, nghỉ việc — UC-002 A2). */
export async function revokeDevice(tx: Tx, actor: Actor, deviceId: string, note?: string | null) {
  const reason = note?.trim() || null
  await loadDevice(tx, actor, deviceId)
  const { count } = await tx.device.updateMany({
    where: { id: deviceId, status: "ACTIVE" },
    data: { status: "REVOKED", reviewedById: actor.id, reviewedAt: new Date(), reviewNote: reason },
  })
  if (count !== 1) throw invalidState("Thiết bị không còn ở trạng thái Đang dùng, vui lòng tải lại trang")
  await writeAudit(tx, {
    actorId: actor.id, action: "device.revoke", targetType: "device", targetId: deviceId,
    before: { status: "ACTIVE" }, after: { status: "REVOKED" }, reason,
  })
  return { status: "REVOKED" as const }
}

export const EXCEPTION_MAX_DAYS = 14

/**
 * API-012 — bật ngoại lệ thiết bị (BR-018, A-43): hiệu lực từ bây giờ đến hết ngày thứ `days` theo giờ VN
 * (bật 13/11, 14 ngày → hết hạn 00:00 27/11). Đang có ngoại lệ hiệu lực → thu hồi cái cũ rồi bật cái mới (= gia hạn).
 */
export async function grantDeviceException(
  tx: Tx,
  actor: Actor,
  input: { userId: string; days: number; reason: string },
  timeZone: string,
) {
  const reason = input.reason.trim()
  if (!reason) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do")
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > EXCEPTION_MAX_DAYS) {
    throw new AppError("VALIDATION_ERROR", `Số ngày từ 1 đến ${EXCEPTION_MAX_DAYS}`)
  }
  assertNotSelf(actor, input.userId)
  const user = await tx.user.findUnique({ where: { id: input.userId }, select: { id: true, onboardedAt: true } })
  if (!user) throw new AppError("NOT_FOUND", "Không tìm thấy nhân viên")
  if (!user.onboardedAt) throw new AppError("NOT_ONBOARDED", "Nhân viên này chưa hoàn tất onboarding — cập nhật ở mục Nhân viên trước")
  // Hai HR bật cùng lúc cho cùng một người → xếp hàng (EXCLUDE vẫn chặn lần cuối)
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.userId}::uuid FOR UPDATE`

  const replaced = await tx.$queryRaw<{ id: string }[]>`
    UPDATE device_exceptions SET revoked_at = now(), revoked_by_id = ${actor.id}::uuid
    WHERE user_id = ${input.userId}::uuid AND revoked_at IS NULL AND valid_to > now()
    RETURNING id`
  const [created] = await tx.$queryRaw<{ id: string; valid_from: Date; valid_to: Date }[]>`
    INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
    VALUES (
      gen_random_uuid(), ${input.userId}::uuid, ${actor.id}::uuid, now(),
      (date_trunc('day', now() AT TIME ZONE ${timeZone}) + ${input.days} * interval '1 day') AT TIME ZONE ${timeZone},
      ${reason}
    )
    RETURNING id, valid_from, valid_to`

  for (const r of replaced) {
    await writeAudit(tx, {
      actorId: actor.id, action: "device_exception.revoke", targetType: "device_exception", targetId: r.id,
      reason: "Gia hạn bằng ngoại lệ mới",
    })
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "device_exception.grant", targetType: "device_exception", targetId: created!.id,
    after: { userId: input.userId, days: input.days, validTo: created!.valid_to.toISOString() }, reason,
  })
  return { id: created!.id, validFrom: created!.valid_from, validTo: created!.valid_to, replacedIds: replaced.map((r) => r.id) }
}

/** API-013 — thu hồi ngoại lệ đang hiệu lực. */
export async function revokeDeviceException(tx: Tx, actor: Actor, exceptionId: string) {
  const ex = await tx.deviceException.findUnique({ where: { id: exceptionId }, select: { userId: true } })
  if (!ex) throw new AppError("NOT_FOUND", "Không tìm thấy ngoại lệ")
  assertNotSelf(actor, ex.userId)
  const count = await tx.$executeRaw`
    UPDATE device_exceptions SET revoked_at = now(), revoked_by_id = ${actor.id}::uuid
    WHERE id = ${exceptionId}::uuid AND revoked_at IS NULL AND valid_to > now()`
  if (count !== 1) throw invalidState("Ngoại lệ đã hết hạn hoặc đã được thu hồi, vui lòng tải lại trang")
  await writeAudit(tx, { actorId: actor.id, action: "device_exception.revoke", targetType: "device_exception", targetId: exceptionId })
  return { ok: true as const }
}

/**
 * Ngoại lệ đang hiệu lực của một người (BR-018) — API-015 (M2-02) dùng để cho chấm không cần chữ ký.
 * Không có / đã hết hạn / đã thu hồi → null (AC-015: chấm bị từ chối).
 */
export async function findActiveDeviceException(tx: Pick<Tx, "$queryRaw">, userId: string) {
  const rows = await tx.$queryRaw<{ id: string; valid_to: Date }[]>`
    SELECT id, valid_to FROM device_exceptions
    WHERE user_id = ${userId}::uuid AND revoked_at IS NULL AND valid_from <= now() AND valid_to > now()
    LIMIT 1`
  return rows[0] ? { id: rows[0].id, validTo: rows[0].valid_to } : null
}
