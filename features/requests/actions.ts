"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction, type Tx } from "@/lib/transaction"
import * as requests from "./requests"

/** MOD-03 — server action của đơn (API-029 → API-033; PER-005, PER-006). Quyền kiểm ở server. */

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const hm = z.string().regex(/^\d{2}:\d{2}$/, "Giờ không hợp lệ")
const kind = z.enum(["LEAVE", "WFH", "TRIP", "CORRECTION", "OFFDAY"])
const id = z.string().uuid()
const reason = z.string().trim().min(1, "Vui lòng nhập lý do").max(500)
const idempotencyKey = z.string().min(8).max(200).optional()

const submitSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["LEAVE", "WFH"]), fromDate: ymd, toDate: ymd, part: z.enum(["FULL", "AM", "PM"]),
    leaveType: z.enum(["ANNUAL", "SICK", "UNPAID", "OTHER"]).optional(), reason, idempotencyKey,
  }),
  z.object({
    kind: z.literal("TRIP"), fromDate: ymd, toDate: ymd,
    destination: z.string().trim().min(1, "Vui lòng nhập nơi đến").max(200),
    purpose: z.string().trim().min(1, "Vui lòng nhập mục đích công tác").max(500), idempotencyKey,
  }),
  z.object({ kind: z.literal("CORRECTION"), workDate: ymd, inTime: hm.nullish(), outTime: hm.nullish(), reason, idempotencyKey }),
  z.object({ kind: z.literal("OFFDAY"), workDate: ymd, mode: z.enum(["SHIFT", "OVERTIME"]), reason, idempotencyKey }),
])

function revalidate() {
  revalidatePath("/requests")
  revalidatePath("/team/requests")
  revalidatePath("/")
  revalidatePath("/me/calendar")
  revalidatePath("/hr/timesheet")
}

/** Lỗi database → mã nghiệp vụ (EXCLUDE trùng ngày 23P01, CHECK). */
function mapDbError(e: unknown): ActionResult<never> | null {
  if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" } }
  if (e instanceof Error && /offday_work_requests_one_active_per_day/.test(e.message)) {
    return { ok: false, error: { code: "REQUEST_OVERLAP", message: "Đã có đơn làm ngày nghỉ đang chờ hoặc đã duyệt cho ngày này" } }
  }
  if (e instanceof Error && /one_pending_per_day/.test(e.message)) {
    return { ok: false, error: { code: "REQUEST_OVERLAP", message: "Đã có đơn bù công đang chờ duyệt cho ngày này" } }
  }
  if (e instanceof Error && /no_overlap|23P01/.test(e.message)) {
    return { ok: false, error: { code: "REQUEST_OVERLAP", message: "Trùng ngày với một đơn khác đang chờ hoặc đã duyệt" } }
  }
  return null
}

/** API-029 → API-031 (+ WFH, làm ngày nghỉ) — FR-025, FR-033, FR-034, FR-052; BR-022, BR-025, BR-026, BR-033, BR-038. */
export async function submitRequest(input: z.input<typeof submitSchema>): Promise<ActionResult<{ id: string; status: string }>> {
  const user = await requireUser()
  try {
    const v = submitSchema.parse(input)
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx) => requests.submitRequest(tx, user, v, today, { timeZone: env.APP_TIMEZONE }))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    return mapDbError(e) ?? toActionError(e)
  }
}

/** API-032 cancelRequest — FR-026. */
export async function cancelRequest(input: { kind: z.infer<typeof kind>; id: string }): Promise<ActionResult<{ status: string }>> {
  const user = await requireUser()
  try {
    const k = kind.parse(input?.kind)
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx) => requests.cancelRequest(tx, user, k, id.parse(input?.id), today))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    return mapDbError(e) ?? toActionError(e)
  }
}

const reviewSchema = z.object({ kind, id, decision: z.enum(["APPROVE", "REJECT"]), note: z.string().max(500).optional() })

/**
 * API-033 reviewRequest — quản lý trực tiếp duyệt / từ chối (BR-034, BR-001, BR-027). HR không duyệt đơn (PO đổi 16/11/2026).
 * Lần tự duyệt bị chặn → ghi nhật ký sau rollback.
 */
export async function reviewRequest(input: z.input<typeof reviewSchema>): Promise<ActionResult<{ status: string }>> {
  const actor = await requirePermission("request.review")
  const v = reviewSchema.safeParse(input)
  if (!v.success) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
  try {
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx: Tx) =>
      requests.reviewRequest(tx, actor, v.data.kind, v.data.id, v.data.decision, v.data.note, { today, timeZone: env.APP_TIMEZONE }),
    )
    revalidate()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      const type = requests.auditTypeOf(v.data.kind)
      await writeAudit(db, { actorId: actor.id, action: `${type}.${v.data.decision === "APPROVE" ? "approve" : "reject"}.denied`, targetType: type, targetId: v.data.id }).catch(
        (err) => console.error("audit", err),
      )
    }
    return mapDbError(e) ?? toActionError(e)
  }
}
