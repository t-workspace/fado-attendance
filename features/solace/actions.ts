"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, FieldError, toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import { setAvailability as setAvail, upsertItem as upsert } from "./catalog"
import { upsertMonthlyBudget as saveBudget } from "./budget"
import { cancelTicket as cancelT, confirmTicket as confirmT, createTicket as createT, rejectTicket as rejectT, type TicketView } from "./tickets"
import { cancelRedemption as cancel, confirmRedemption as confirm, createRedemption as create, lookupRedemption as lookup, type CounterView, type Voucher } from "./redemptions"

/**
 * MOD-07 Solace — server action (API-047 → API-053). Quyền kiểm ở server: Nhân viên Solace quản lý món và
 * cập nhật Còn / Tạm hết, mọi người tạo phiếu của mình (PER-018), Quầy xác nhận (PER-018), Admin đặt ngân sách (PER-015).
 */

const uuid = z.string().uuid()
const today = () => localDate(new Date(), env.APP_TIMEZONE)
type FieldResult<T> = ActionResult<T> & { field?: string }

const invalid = (e: z.ZodError): FieldResult<never> => ({
  ok: false, error: { code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" }, field: String(e.issues[0]?.path[0] ?? ""),
})
const fail = (e: unknown): FieldResult<never> =>
  e instanceof FieldError ? { ok: false, error: { code: e.code, message: e.message }, field: e.field } : toActionError(e)

function revalidateSolace() {
  for (const p of ["/rewards/solace", "/rewards", "/solace/counter", "/solace/catalog", "/hr/rewards-report"]) revalidatePath(p)
}

// ===== FR-039 danh mục =====

const itemSchema = z.object({
  id: uuid.optional(),
  name: z.string().max(200),
  priceVnd: z.number().int("Giá bán phải là số nguyên"),
  isAddon: z.boolean(),
  active: z.boolean(),
})

/** API-047 upsertSolaceItem — Nhân viên Solace. */
export async function upsertSolaceItem(input: z.input<typeof itemSchema>): Promise<FieldResult<{ id: string }>> {
  const actor = await requirePermission("solace.catalog")
  const v = itemSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const row = await withTransaction((tx) => upsert(tx, actor, v.data))
    revalidateSolace()
    return { ok: true, data: { id: row.id } }
  } catch (e) {
    return fail(e)
  }
}

const availSchema = z.object({ id: uuid, availability: z.enum(["AVAILABLE", "OUT_OF_STOCK"]) })

/** API-048 setItemAvailability — Nhân viên Solace. */
export async function setItemAvailability(input: z.input<typeof availSchema>): Promise<ActionResult<{ id: string }>> {
  const actor = await requirePermission("solace.catalog")
  const v = availSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const row = await withTransaction((tx) => setAvail(tx, actor, v.data))
    revalidateSolace()
    return { ok: true, data: { id: row.id } }
  } catch (e) {
    return toActionError(e)
  }
}

// ===== FR-040 phiếu =====

const createSchema = z.object({ itemId: uuid, idempotencyKey: z.string().uuid() })

/** API-049 createRedemption — phiếu của chính mình. */
export async function createRedemption(input: z.input<typeof createSchema>): Promise<ActionResult<Voucher>> {
  const user = await requireUser()
  const v = createSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) => create(tx, user, v.data, today()))
    revalidatePath("/rewards/solace")
    revalidatePath("/rewards")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

/** Huỷ phiếu đang giữ của chính mình → trả điểm ngay. */
export async function cancelRedemption(input: { id: string }): Promise<ActionResult<{ ok: true }>> {
  const user = await requireUser()
  const id = uuid.safeParse(input?.id)
  if (!id.success) return invalid(id.error)
  try {
    const data = await withTransaction((tx) => cancel(tx, user, id.data))
    revalidatePath("/rewards/solace")
    revalidatePath("/rewards")
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

const codeSchema = z.string().trim().min(1, "Vui lòng nhập mã phiếu").max(64)

/** Quầy quét / gõ mã → xem phiếu (chưa trừ điểm). */
export async function lookupRedemption(input: { code: string }): Promise<ActionResult<CounterView>> {
  await requirePermission("solace.counter")
  const v = codeSchema.safeParse(input?.code)
  if (!v.success) return invalid(v.error)
  try {
    return { ok: true, data: await lookup(db, v.data) }
  } catch (e) {
    return toActionError(e)
  }
}

/** API-050 confirmRedemption — Nhân viên Solace. Tự xác nhận phiếu của mình → chặn + nhật ký `.denied` (BR-001). */
export async function confirmRedemption(input: { id: string }): Promise<ActionResult<CounterView>> {
  const actor = await requirePermission("solace.counter")
  const id = uuid.safeParse(input?.id)
  if (!id.success) return invalid(id.error)
  try {
    const data = await withTransaction((tx) => confirm(tx, actor, id.data))
    revalidateSolace()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: "redemption.confirm.denied", targetType: "redemption", targetId: id.data }).catch(() => {})
    }
    return toActionError(e)
  }
}

// ===== Ticket đổi điểm =====

const ticketSchema = z.object({
  items: z.array(z.object({ itemId: uuid, quantity: z.number().int("Số lượng phải là số nguyên") })).min(1, "Vui lòng chọn ít nhất một món").max(60),
  idempotencyKey: z.string().uuid(),
})

function revalidateTickets() {
  for (const p of ["/rewards/solace", "/rewards/solace/history", "/rewards", "/solace/tickets", "/hr/rewards-report"]) revalidatePath(p)
}

/** Nhân viên tạo Ticket PENDING cho chính mình — giữ điểm, chưa trừ. */
export async function createTicket(input: z.input<typeof ticketSchema>): Promise<ActionResult<TicketView>> {
  const user = await requireUser()
  const v = ticketSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) => createT(tx, user, v.data, today()))
    revalidateTickets()
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

/** Nhân viên huỷ Ticket của mình khi còn PENDING. */
export async function cancelTicket(input: { id: string }): Promise<ActionResult<TicketView>> {
  const user = await requireUser()
  const id = uuid.safeParse(input?.id)
  if (!id.success) return invalid(id.error)
  try {
    const data = await withTransaction((tx) => cancelT(tx, user, id.data))
    revalidateTickets()
    return { ok: true, data }
  } catch (e) {
    return toActionError(e)
  }
}

/** Solace xác nhận đã giao hàng → trừ điểm (một lần). Tự xác nhận Ticket của mình → chặn + nhật ký `.denied` (BR-001). */
export async function confirmTicket(input: { id: string }): Promise<ActionResult<TicketView>> {
  const actor = await requirePermission("solace.counter")
  const id = uuid.safeParse(input?.id)
  if (!id.success) return invalid(id.error)
  try {
    const data = await withTransaction((tx) => confirmT(tx, actor, id.data))
    revalidateTickets()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: "redemption_ticket.confirm.denied", targetType: "redemption_ticket", targetId: id.data }).catch(() => {})
    }
    return toActionError(e)
  }
}

const rejectSchema = z.object({ id: uuid, reason: z.string().trim().min(1, "Vui lòng nhập lý do từ chối").max(500, "Lý do tối đa 500 ký tự") })

/** Solace từ chối Ticket — bắt buộc lý do; giải phóng điểm giữ. */
export async function rejectTicket(input: z.input<typeof rejectSchema>): Promise<FieldResult<TicketView>> {
  const actor = await requirePermission("solace.counter")
  const v = rejectSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const data = await withTransaction((tx) => rejectT(tx, actor, v.data.id, v.data.reason))
    revalidateTickets()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: "redemption_ticket.reject.denied", targetType: "redemption_ticket", targetId: v.data.id }).catch(() => {})
    }
    return toActionError(e)
  }
}

// ===== FR-041 ngân sách =====

const budgetSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Vui lòng chọn tháng"),
  budgetVnd: z.number().int("Ngân sách phải là số nguyên"),
  onExceed: z.enum(["WARN", "PAUSE_BOX"]),
})

/** API-053 upsertMonthlyBudget — Admin. */
export async function upsertMonthlyBudget(input: z.input<typeof budgetSchema>): Promise<FieldResult<{ month: string }>> {
  const actor = await requirePermission("reward_rules.manage")
  const v = budgetSchema.safeParse(input)
  if (!v.success) return invalid(v.error)
  try {
    const r = await withTransaction((tx) => saveBudget(tx, actor, { ...v.data, month: `${v.data.month}-01` }))
    revalidatePath("/hr/rewards-report")
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: { month: r.month } }
  } catch (e) {
    return fail(e)
  }
}
