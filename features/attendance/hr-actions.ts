"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requirePermission, requireUser } from "@/lib/auth"
import { env } from "@/lib/env"
import { toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import * as reports from "./error-reports"
import { createIncident as create, FieldError } from "./incidents"
import { parseHm, withoutLateLimit } from "./engine/work-minutes"
import { deleteWorkSchedule as delSchedule, saveWorkSchedule as saveSchedule } from "./work-rules"
import { voidAttendanceEvent as voidEvent } from "./void-event"

/**
 * Server action của Epic M7 (sửa sai): API-026 sự cố, API-027 / API-028 báo lỗi. Chấm hộ (API-025) đã bỏ 16/11/2026 —
 * nhân viên tự chấm, quên / không chấm được thì tạo đơn bù công (FR-025).
 * Quyền kiểm ở server: `requirePermission()` theo lib/permissions.ts (PER-008, PER-011, PER-020), `assertNotSelf` trong hàm nghiệp vụ (BR-001).
 */

const uuid = z.string().uuid()
const hm = z.string().regex(/^\d{2}:\d{2}$/)

const invalid = (e: z.ZodError): ActionResult<never> => ({ ok: false, error: { code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" } })

const incidentSchema = z.object({
  date: z.string(), startTime: z.string(), endTime: z.string(), scope: z.enum(["ALL", "LIST"]),
  userIds: z.array(uuid).max(500).optional(), inTime: hm.nullish().or(z.literal("")), outTime: hm.nullish().or(z.literal("")),
  description: z.string().max(1000),
})

export type IncidentResult = ActionResult<{ incidentId: string; affected: number }> & { field?: string }

/** API-026 createIncident — FR-028, BR-024. Lỗi trả kèm tên trường (AC-095). */
export async function createIncident(input: z.input<typeof incidentSchema>): Promise<IncidentResult> {
  const actor = await requirePermission("incident.manage")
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
  const actor = await requirePermission("incident.manage")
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
  checkOpen: hmField, workStart: hmField, lunchStart: hmField, lunchEnd: hmField, workEnd: hmField, checkClose: hmField,
  note: z.string().max(500).optional().nullable(),
})
export type WorkScheduleResult = ActionResult<{ id: string; effectiveFrom: string }> & { field?: string }

/** API-055 saveWorkSchedule — HR (PER-011). Giờ "HH:mm" → phút; lỗi trả kèm tên trường. */
export async function saveWorkSchedule(input: z.input<typeof scheduleSchema>): Promise<WorkScheduleResult> {
  const actor = await requirePermission("schedule.manage")
  const v = scheduleSchema.safeParse(input)
  if (!v.success) return { ...invalid(v.error), field: String(v.error.issues[0]?.path[0] ?? "") }
  try {
    const m = (s: string) => parseHm(s)!
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx) =>
      // Quy tắc v3 (PO 18/11/2026): không còn hạn vào muộn — lưu = giờ nghỉ trưa (withoutLateLimit)
      saveSchedule(tx, actor, withoutLateLimit({
        effectiveFrom: v.data.effectiveFrom, note: v.data.note ?? null,
        checkOpen: m(v.data.checkOpen), workStart: m(v.data.workStart), lateLimit: 0,
        lunchStart: m(v.data.lunchStart), lunchEnd: m(v.data.lunchEnd), workEnd: m(v.data.workEnd), checkClose: m(v.data.checkClose),
      }), today),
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
  const actor = await requirePermission("schedule.manage")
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

// ===== API-067 — HR / Admin gỡ lần chấm nhầm (BR-006 sửa 18/11/2026, PER-023) =====

const voidSchema = z.object({ eventId: z.string().uuid(), reason: z.string().max(500) })

export async function voidAttendanceEvent(input: z.input<typeof voidSchema>): Promise<ActionResult<{ voided: number }>> {
  const actor = await requirePermission("attendance.void")
  const v = voidSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) =>
      voidEvent(tx, actor, v.data, localDate(new Date(), env.APP_TIMEZONE), env.APP_TIMEZONE),
    )
    revalidatePath("/hr/timesheet", "layout")
    revalidatePath("/")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}
