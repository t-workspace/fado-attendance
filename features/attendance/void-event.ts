import "server-only"
import { writeAudit } from "@/lib/audit"
import { AppError } from "@/lib/errors"
import { assertNotSelf } from "@/lib/rbac"
import { localTime } from "@/lib/time"
import { lockUser, type Tx } from "@/lib/transaction"
import { isLocked, lockedThrough } from "./engine/timesheet"
import { formatYmd } from "./engine/workday"

/**
 * API-067 voidAttendanceEvent — HR / Admin gỡ lần chấm nhầm (BR-006 sửa 18/11/2026, PER-023 `attendance.void`).
 * Mỗi ngày chỉ một lần vào, một lần ra; chấm nhầm thì nhân viên tạo đơn bù công, hoặc nhờ HR / Admin gỡ lần chấm để chấm lại.
 * Không xoá, không sửa giờ (ADR-012): đặt `voided_at` + ghi nhật ký có lý do. Gỡ lần vào thì gỡ luôn lần ra của ngày đó
 * (lần ra không có lần vào là "Cần HR kiểm tra"). Không gỡ được ngày thuộc kỳ đã chốt (BR-036); không gỡ của chính mình (BR-001).
 * Điểm đã cộng (hộp, dư công) giữ nguyên — không thu hồi.
 */
export async function voidAttendanceEvent(tx: Tx, actor: { id: string }, input: { eventId: string; reason: string }, today: string, timeZone: string) {
  const reason = input.reason.trim()
  if (!reason) throw new AppError("REASON_REQUIRED", "Vui lòng nhập lý do gỡ lần chấm")
  if (reason.length > 500) throw new AppError("VALIDATION_ERROR", "Lý do tối đa 500 ký tự")
  const ev = await tx.attendanceEvent.findUnique({
    where: { id: input.eventId },
    select: { id: true, userId: true, kind: true, occurredAt: true, source: true, workDate: true, voidedAt: true },
  })
  if (!ev || !ev.workDate) throw new AppError("NOT_FOUND", "Không tìm thấy lần chấm")
  assertNotSelf(actor, ev.userId)
  await lockUser(tx, ev.userId)
  const date = ev.workDate.toISOString().slice(0, 10)
  if (isLocked(date, today)) {
    throw new AppError("PERIOD_LOCKED", `Kỳ công đến ${formatYmd(lockedThrough(today), false)} đã chốt — không gỡ lần chấm của ngày đã chốt`)
  }
  const now = new Date()
  const { count } = await tx.attendanceEvent.updateMany({ where: { id: ev.id, voidedAt: null }, data: { voidedAt: now, voidedById: actor.id } })
  if (count !== 1) throw new AppError("INVALID_STATE", "Lần chấm này đã được gỡ / thay thế, vui lòng tải lại trang")
  let alsoOut = 0
  if (ev.kind === "IN") {
    alsoOut = (
      await tx.attendanceEvent.updateMany({
        where: { userId: ev.userId, workDate: ev.workDate, kind: "OUT", voidedAt: null },
        data: { voidedAt: now, voidedById: actor.id },
      })
    ).count
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "attendance_event.void", targetType: "attendance_event", targetId: ev.id,
    before: { userId: ev.userId, date, kind: ev.kind, time: localTime(ev.occurredAt, timeZone), source: ev.source },
    after: { voided: true, alsoVoidedOut: alsoOut },
    reason,
  })
  return { voided: 1 + alsoOut }
}
