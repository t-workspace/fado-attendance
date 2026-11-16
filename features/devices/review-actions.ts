"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { Prisma } from "@/lib/generated/prisma/client"
import type { SessionUser } from "@/lib/rbac"
import { withTransaction, type Tx } from "@/lib/transaction"
import * as review from "./review"

const id = z.string().uuid()
const note = z.string().max(500)

/**
 * Khung chung cho action của HR ở SCR-011 (PER-003, PER-004): kiểm vai trò ở server, chạy trong transaction,
 * lần thử tự thao tác bị BR-001 chặn thì ghi nhật ký sau khi rollback (UC-002 E3, AC-013).
 */
async function hrAction<T>(
  audit: { action: string; targetType: string; targetId?: string },
  run: (tx: Tx, actor: SessionUser) => Promise<T>,
): Promise<ActionResult<T>> {
  const actor = await requirePermission("device.review") // redirect nằm ngoài try (Next.js)
  try {
    const data = await withTransaction((tx) => run(tx, actor))
    revalidatePath("/hr/devices")
    revalidatePath("/me/device")
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: `${audit.action}.denied`, targetType: audit.targetType, targetId: audit.targetId }).catch(
        (err) => console.error("audit", err),
      )
    }
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    if (
      (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") ||
      (e instanceof Error && /devices_one_active_per_user|device_exceptions_no_overlap/.test(e.message))
    ) {
      return { ok: false, error: { code: "CONFLICT", message: "Dữ liệu vừa được người khác thay đổi, vui lòng tải lại trang" } }
    }
    return toActionError(e)
  }
}

/** API-009 approveDevice — FR-006. */
export async function approveDevice(input: { deviceId: string }) {
  const deviceId = id.safeParse(input?.deviceId).data
  return hrAction({ action: "device.approve", targetType: "device", targetId: deviceId }, (tx, actor) =>
    review.approveDevice(tx, actor, id.parse(deviceId)),
  )
}

/** API-010 rejectDevice — FR-006, lý do bắt buộc. */
export async function rejectDevice(input: { deviceId: string; note: string }) {
  const deviceId = id.safeParse(input?.deviceId).data
  return hrAction({ action: "device.reject", targetType: "device", targetId: deviceId }, (tx, actor) =>
    review.rejectDevice(tx, actor, id.parse(deviceId), note.parse(input.note)),
  )
}

/** API-011 revokeDevice — FR-006. */
export async function revokeDevice(input: { deviceId: string; note?: string }) {
  const deviceId = id.safeParse(input?.deviceId).data
  return hrAction({ action: "device.revoke", targetType: "device", targetId: deviceId }, (tx, actor) =>
    review.revokeDevice(tx, actor, id.parse(deviceId), note.optional().parse(input.note)),
  )
}

const grantSchema = z.object({
  userId: id,
  days: z.coerce.number().int().min(1).max(review.EXCEPTION_MAX_DAYS),
  reason: note,
})

/** API-012 grantDeviceException — FR-007, BR-018. */
export async function grantDeviceException(input: { userId: string; days: number; reason: string }) {
  const userId = id.safeParse(input?.userId).data
  return hrAction({ action: "device_exception.grant", targetType: "user", targetId: userId }, async (tx, actor) => {
    const r = await review.grantDeviceException(tx, actor, grantSchema.parse(input), env.APP_TIMEZONE)
    return { validTo: r.validTo.toISOString() }
  })
}

/** API-013 revokeDeviceException — FR-007. */
export async function revokeDeviceException(input: { exceptionId: string }) {
  const exceptionId = id.safeParse(input?.exceptionId).data
  return hrAction({ action: "device_exception.revoke", targetType: "device_exception", targetId: exceptionId }, (tx, actor) =>
    review.revokeDeviceException(tx, actor, id.parse(exceptionId)),
  )
}
