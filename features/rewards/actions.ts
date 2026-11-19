"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { Prisma } from "@/lib/generated/prisma/client"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import { deleteGreeting as deleteG, upsertGreeting as upsertG, type GreetingRow } from "./greetings"
import { setHonorHidden as setHidden } from "./honors"
import { saveRewardRuleSet as saveRules, saveRuleSetSchema } from "./rules"
import { adjustPoints as adjust, getWallet, type Wallet } from "./wallet"

const invalid = (e: unknown) => e instanceof z.ZodError
const invalidResult = { ok: false as const, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }

/** API-037 saveRewardRuleSet — FR-020, PER-015 (Admin). Trong hạn dùng bởi script nạp quy tắc; UI sửa ở FR-043 (sau hạn). */
export async function saveRewardRuleSet(input: z.input<typeof saveRuleSetSchema>): Promise<ActionResult<{ version: number; effectiveFrom: string }>> {
  const actor = await requirePermission("reward_rules.manage")
  try {
    const v = saveRuleSetSchema.parse(input)
    const r = await withTransaction((tx) => saveRules(tx, actor, { config: v.config, effectiveFrom: v.effectiveFrom }, localDate(new Date(), env.APP_TIMEZONE)))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: r }
  } catch (e) {
    if (invalid(e)) return invalidResult
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: { code: "CONFLICT", message: "Quy tắc vừa được người khác lưu, vui lòng tải lại trang" } }
    }
    return toActionError(e)
  }
}

const greetingSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["MORNING", "GOODBYE"]),
  text: z.string().max(400),
  active: z.boolean(),
})

/** API-038 upsertGreeting — FR-013, PER-015 (Admin). */
export async function upsertGreeting(input: z.input<typeof greetingSchema>): Promise<ActionResult<GreetingRow>> {
  const actor = await requirePermission("attendance_settings.manage")
  try {
    const v = greetingSchema.parse(input)
    const row = await withTransaction((tx) => upsertG(tx, actor, v))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: row }
  } catch (e) {
    if (invalid(e)) return invalidResult
    return toActionError(e)
  }
}

/** API-039 deleteGreeting — FR-013, PER-015 (Admin). */
export async function deleteGreeting(input: { id: string }): Promise<ActionResult<{ ok: true }>> {
  const actor = await requirePermission("attendance_settings.manage")
  try {
    const id = z.string().uuid().parse(input?.id)
    const r = await withTransaction((tx) => deleteG(tx, actor, id))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: r }
  } catch (e) {
    if (invalid(e)) return invalidResult
    return toActionError(e)
  }
}

const walletSchema = z.object({ userId: z.string().uuid().optional(), page: z.number().int().min(1).max(10_000).default(1) })

/** API-036 getMyRewards — FR-019, PER-012: của mình; HR xem mọi người; người khác → 403 FORBIDDEN (AC-068, BR-032). */
export async function getMyRewards(input: z.input<typeof walletSchema>): Promise<ActionResult<Wallet>> {
  const actor = await requireUser()
  try {
    const v = walletSchema.parse(input ?? {})
    return { ok: true, data: await getWallet(db, actor, { userId: v.userId ?? actor.id, page: v.page }) }
  } catch (e) {
    if (invalid(e)) return invalidResult
    return toActionError(e)
  }
}

const adjustSchema = z.object({
  userId: z.string().uuid(),
  amount: z.number().int(),
  reason: z.string().max(1000),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
})

/** API-040 adjustPoints — FR-019, PER-013 (HR, trừ của mình). Lần tự điều chỉnh bị chặn được ghi nhật ký (BR-001). */
export async function adjustPoints(input: z.input<typeof adjustSchema>): Promise<ActionResult<{ txId: string; balance: number }>> {
  const actor = await requirePermission("points.adjust")
  try {
    const v = adjustSchema.parse(input)
    const r = await withTransaction((tx) => adjust(tx, actor, v))
    revalidatePath("/hr/timesheet", "layout")
    revalidatePath("/rewards")
    return { ok: true, data: r }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: "point.adjust.denied", targetType: "user", targetId: actor.id }).catch((err) =>
        console.error("audit", err),
      )
    }
    if (invalid(e)) return invalidResult
    return toActionError(e)
  }
}

/** Đánh dấu đã mở hộp quà hôm nay (mỗi người một lần mỗi ngày, mọi thiết bị) — chỉ hộp của chính mình. */
export async function markBoxOpenedToday(): Promise<ActionResult<{ ok: true }>> {
  const actor = await requireUser()
  try {
    const today = localDate(new Date(), env.APP_TIMEZONE)
    await db.rewardBox.updateMany({
      where: { userId: actor.id, workDate: new Date(`${today}T00:00:00.000Z`), openedAt: null },
      data: { openedAt: new Date() },
    })
    return { ok: true, data: { ok: true } }
  } catch (e) {
    return toActionError(e)
  }
}

const honorSchema =z.object({ hidden: z.boolean() })

/** API-066 setHonorHidden — FR-051, BR-037: mỗi người tự ẩn / hiện tên mình trên SCR-026 (không sửa được người khác). */
export async function setHonorHidden(input: z.input<typeof honorSchema>): Promise<ActionResult<{ hidden: boolean }>> {
  const actor = await requireUser()
  try {
    const v = honorSchema.parse(input)
    const r = await setHidden(db, actor.id, v.hidden)
    revalidatePath("/rewards/honors")
    return { ok: true, data: r }
  } catch (e) {
    if (invalid(e)) return invalidResult
    return toActionError(e)
  }
}
