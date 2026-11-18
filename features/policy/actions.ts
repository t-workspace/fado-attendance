"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requirePermission, requireUser } from "@/lib/auth"
import { env } from "@/lib/env"
import { toActionError, type ActionResult } from "@/lib/errors"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import { acceptPolicy as accept, MAX_POLICY_CHARS, publishPolicy as publish, type PolicyView } from "./policy"

const today = () => localDate(new Date(), env.APP_TIMEZONE)
const invalid = { ok: false as const, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }

/** API-014 acceptPolicy — FR-024, PER-001 (của mình). */
export async function acceptPolicy(input: { policyVersionId: string }): Promise<ActionResult<{ acceptedAt: string }>> {
  const user = await requireUser()
  try {
    const { policyVersionId } = z.object({ policyVersionId: z.string().uuid() }).parse(input)
    const r = await withTransaction((tx) => accept(tx, user, { policyVersionId }, today()))
    revalidatePath("/", "layout")
    return { ok: true, data: { acceptedAt: r.acceptedAt.toISOString() } }
  } catch (e) {
    if (e instanceof z.ZodError) return invalid
    return toActionError(e)
  }
}

/** SCR-019 — Admin ban hành nội quy (PER-015). */
export async function publishPolicy(input: { contentMd: string; effectiveFrom: string }): Promise<ActionResult<PolicyView>> {
  const admin = await requirePermission("attendance_settings.manage")
  try {
    const v = z.object({ contentMd: z.string().max(MAX_POLICY_CHARS + 1_000), effectiveFrom: z.string() }).parse(input)
    const row = await withTransaction((tx) => publish(tx, admin, v, today()))
    revalidatePath("/", "layout")
    return { ok: true, data: row }
  } catch (e) {
    if (e instanceof z.ZodError) return invalid
    return toActionError(e)
  }
}
