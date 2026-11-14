"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requireRole, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction, type Tx } from "@/lib/transaction"
import * as requests from "./requests"

/** MOD-03 — server action của đơn (API-030, API-032, API-033; PER-005, PER-006). Quyền kiểm ở server. */

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const kind = z.enum(["LEAVE", "WFH"])
const id = z.string().uuid()

const submitSchema = z.object({
  kind,
  fromDate: ymd,
  toDate: ymd,
  part: z.enum(["FULL", "AM", "PM"]),
  leaveType: z.enum(["ANNUAL", "SICK", "UNPAID", "OTHER"]).optional(),
  reason: z.string().trim().min(1, "Vui lòng nhập lý do").max(500),
  idempotencyKey: z.string().min(8).max(100).optional(),
})

function revalidate() {
  revalidatePath("/requests")
  revalidatePath("/hr/requests")
  revalidatePath("/")
}

/** Lỗi database → mã nghiệp vụ (EXCLUDE trùng ngày 23P01, CHECK). */
function mapDbError(e: unknown): ActionResult<never> | null {
  if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" } }
  if (e instanceof Error && /no_overlap|23P01/.test(e.message)) {
    return { ok: false, error: { code: "REQUEST_OVERLAP", message: "Trùng ngày với một đơn khác đang chờ hoặc đã duyệt" } }
  }
  return null
}

/** API-030 submitLeaveRequest / submitWfhRequest — FR-033, BR-025, BR-033. */
export async function submitRequest(input: z.input<typeof submitSchema>): Promise<ActionResult<{ id: string; status: string }>> {
  const user = await requireUser()
  try {
    const v = submitSchema.parse(input)
    const today = localDate(new Date(), env.APP_TIMEZONE)
    const data = await withTransaction((tx) => requests.submitRequest(tx, user, v, today))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    return mapDbError(e) ?? toActionError(e)
  }
}

/** API-032 cancelRequest — FR-026. */
export async function cancelRequest(input: { kind: "LEAVE" | "WFH"; id: string }): Promise<ActionResult<{ status: string }>> {
  const user = await requireUser()
  try {
    const k = kind.parse(input?.kind)
    const data = await withTransaction((tx) => requests.cancelRequest(tx, user, k, id.parse(input?.id)))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    return mapDbError(e) ?? toActionError(e)
  }
}

const reviewSchema = z.object({ kind, id, decision: z.enum(["APPROVE", "REJECT"]), note: z.string().max(500).optional() })

/** API-033 reviewRequest — HR duyệt / từ chối (BR-001, BR-027). Lần tự duyệt bị chặn → ghi nhật ký sau rollback. */
export async function reviewRequest(input: z.input<typeof reviewSchema>): Promise<ActionResult<{ status: string }>> {
  const actor = await requireRole("HR")
  const v = reviewSchema.safeParse(input)
  if (!v.success) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
  try {
    const data = await withTransaction((tx: Tx) => requests.reviewRequest(tx, actor, v.data.kind, v.data.id, v.data.decision, v.data.note))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      const type = v.data.kind === "LEAVE" ? "leave_request" : "wfh_request"
      await writeAudit(db, { actorId: actor.id, action: `${type}.${v.data.decision === "APPROVE" ? "approve" : "reject"}.denied`, targetType: type, targetId: v.data.id }).catch(
        (err) => console.error("audit", err),
      )
    }
    return mapDbError(e) ?? toActionError(e)
  }
}
