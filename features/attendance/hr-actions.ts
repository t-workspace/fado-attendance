"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requireRole, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import { isOneInPerDayViolation } from "./check"
import * as reports from "./error-reports"
import { createIncident as create, FieldError } from "./incidents"
import { proxyCheck as proxy, setNoSuitableDevice as setFlag } from "./proxy"
import { parseHm } from "./engine/work-minutes"
import { deleteWorkSchedule as delSchedule, saveWorkSchedule as saveSchedule } from "./work-rules"

/**
 * Server action của Epic M7 (sửa sai): API-025 chấm hộ, API-026 sự cố, API-027 / API-028 báo lỗi; cờ "Không có máy phù hợp".
 * Quyền kiểm ở server: `requireRole("HR")` (PER-007, PER-008, PER-020 xem), `assertNotSelf` trong hàm nghiệp vụ (BR-001).
 */

const uuid = z.string().uuid()
const hm = z.string().regex(/^\d{2}:\d{2}$/)

const invalid = (e: z.ZodError): ActionResult<never> => ({ ok: false, error: { code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" } })

/** BR-001 — lần thử tự thao tác bị chặn vẫn ghi nhật ký (sau rollback). */
async function auditDenied(actorId: string, action: string, targetId: string) {
  await writeAudit(db, { actorId, action: `${action}.denied`, targetType: "user", targetId }).catch((e) => console.error("audit", e))
}

const proxySchema = z.object({
  userId: uuid, kind: z.enum(["IN", "OUT"]), reason: z.string().trim().max(300), idempotencyKey: z.string().uuid(),
})

/** API-025 proxyCheck — FR-027, BR-023. */
export async function proxyCheck(input: z.input<typeof proxySchema>) {
  const actor = await requireRole("HR")
  const v = proxySchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) => proxy(tx, actor, v.data, env.APP_TIMEZONE))
    revalidatePath("/hr/proxy")
    revalidatePath("/hr/timesheet")
    return { ok: true as const, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await auditDenied(actor.id, "attendance.proxy", v.data.userId)
      return { ok: false as const, error: { code: e.code, message: "Không được chấm hộ cho chính mình" } }
    }
    if (isOneInPerDayViolation(e)) return { ok: false as const, error: { code: "ALREADY_CHECKED_IN", message: "Người này vừa chấm vào — tải lại trang" } }
    return toActionError(e)
  }
}

/** Cờ "Không có máy phù hợp" (BR-023). */
export async function setNoSuitableDevice(input: { userId: string; value: boolean }): Promise<ActionResult<{ noSuitableDevice: boolean }>> {
  const actor = await requireRole("HR")
  const userId = uuid.safeParse(input?.userId)
  if (!userId.success || typeof input.value !== "boolean") return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
  try {
    const data = await withTransaction((tx) => setFlag(tx, actor, userId.data, input.value))
    revalidatePath("/hr/proxy")
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await auditDenied(actor.id, "user.no_suitable_device", userId.data)
      return { ok: false, error: { code: e.code, message: "Không tự đổi cờ cho chính mình" } }
    }
    return toActionError(e)
  }
}

const incidentSchema = z.object({
  date: z.string(), startTime: z.string(), endTime: z.string(), scope: z.enum(["ALL", "LIST"]),
  userIds: z.array(uuid).max(500).optional(), inTime: hm.nullish().or(z.literal("")), outTime: hm.nullish().or(z.literal("")),
  description: z.string().max(1000),
})

export type IncidentResult = ActionResult<{ incidentId: string; affected: number }> & { field?: string }

/** API-026 createIncident — FR-028, BR-024. Lỗi trả kèm tên trường (AC-095). */
export async function createIncident(input: z.input<typeof incidentSchema>): Promise<IncidentResult> {
  const actor = await requireRole("HR")
  const v = incidentSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction(
      (tx) => create(tx, actor, { ...v.data, inTime: v.data.inTime || null, outTime: v.data.outTime || null }, { today, timeZone: env.APP_TIMEZONE }),
      { timeout: 60_000 },
    )
    revalidatePath("/hr/incidents")
    revalidatePath("/hr/timesheet")
    return { ok: true, data }
  } catch (e) {
    if (e instanceof FieldError) return { ok: false, error: { code: e.code, message: e.message }, field: e.field }
    return toActionError(e)
  }
}

const reportSchema = z.object({
  message: z.string().trim().min(1, "Vui lòng mô tả lỗi bạn gặp").max(2000),
  lastErrorCode: z.string().max(100).nullish(),
  clientInfo: z.record(z.string().max(40), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).optional(),
})

/** API-027 submitErrorReport — mọi người (PER-020, của mình). */
export async function submitErrorReport(input: z.input<typeof reportSchema>): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const v = reportSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) => reports.submitErrorReport(tx, user, v.data))
    revalidatePath("/hr/incidents")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

/** API-028 markErrorReportHandled — HR. */
export async function markErrorReportHandled(input: { id: string }): Promise<ActionResult<{ handled: boolean }>> {
  const actor = await requireRole("HR")
  const id = uuid.safeParse(input?.id)
  if (!id.success) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
  try {
    const data = await withTransaction((tx) => reports.markErrorReportHandled(tx, actor, id.data))
    revalidatePath("/hr/incidents")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

// ===== M12-02 — giờ làm việc (SCR-023) =====

const hmField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ không hợp lệ")
const scheduleSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Vui lòng chọn ngày áp dụng"),
  checkOpen: hmField, workStart: hmField, lateLimit: hmField, lunchStart: hmField, lunchEnd: hmField, workEnd: hmField, checkClose: hmField,
  note: z.string().max(500).optional().nullable(),
})
export type WorkScheduleResult = ActionResult<{ id: string; effectiveFrom: string }> & { field?: string }

/** API-055 saveWorkSchedule — HR (PER-011). Giờ "HH:mm" → phút; lỗi trả kèm tên trường. */
export async function saveWorkSchedule(input: z.input<typeof scheduleSchema>): Promise<WorkScheduleResult> {
  const actor = await requireRole("HR")
  const v = scheduleSchema.safeParse(input)
  if (!v.success) return { ...invalid(v.error), field: String(v.error.issues[0]?.path[0] ?? "") }
  try {
    const m = (s: string) => parseHm(s)!
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx) =>
      saveSchedule(tx, actor, {
        effectiveFrom: v.data.effectiveFrom, note: v.data.note ?? null,
        checkOpen: m(v.data.checkOpen), workStart: m(v.data.workStart), lateLimit: m(v.data.lateLimit),
        lunchStart: m(v.data.lunchStart), lunchEnd: m(v.data.lunchEnd), workEnd: m(v.data.workEnd), checkClose: m(v.data.checkClose),
      }, today),
    )
    revalidatePath("/hr/work-schedule")
    revalidatePath("/policy")
    revalidatePath("/")
    return { ok: true, data }
  } catch (e) {
    if (e instanceof FieldError) return { ok: false, error: { code: e.code, message: e.message }, field: e.field }
    return toActionError(e)
  }
}

/** API-056 deleteWorkSchedule — HR; chỉ bộ chưa tới ngày áp dụng. */
export async function deleteWorkSchedule(input: { id: string }): Promise<ActionResult<{ ok: true }>> {
  const actor = await requireRole("HR")
  const id = uuid.safeParse(input?.id)
  if (!id.success) return invalid(id.error)
  try {
    const data = await withTransaction((tx) => delSchedule(tx, actor, id.data, localDate(new Date(), env.APP_TIMEZONE)))
    revalidatePath("/hr/work-schedule")
    revalidatePath("/policy")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}
