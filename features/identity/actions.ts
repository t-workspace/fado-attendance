"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { AppError, FieldError, toActionError, type ActionResult } from "@/lib/errors"
import { withTransaction } from "@/lib/transaction"
import * as accounts from "./accounts"

/** MOD-00 — server action tài khoản & RBAC (SCR-018, SCR-024, SCR-030). Quyền kiểm ở server; BR-001 bị chặn → ghi nhật ký sau rollback. */

type FieldResult<T> = ActionResult<T> & { field?: string }
const fail = (e: unknown): FieldResult<never> =>
  e instanceof FieldError ? { ok: false, error: { code: e.code, message: e.message }, field: e.field } : toActionError(e)
const invalid = (): FieldResult<never> => ({ ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } })

function revalidate() {
  for (const p of ["/admin/users", "/admin/roles", "/hr/employees", "/hr/timesheet"]) revalidatePath(p)
}

/** Chạy thao tác; tự sửa mình (BR-001) → nhật ký ".denied" ghi ngoài transaction đã rollback. */
async function run<T>(actor: { id: string }, deniedAction: string, targetId: string | undefined, fn: () => Promise<T>): Promise<FieldResult<T>> {
  try {
    const data = await fn()
    revalidate()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: `${deniedAction}.denied`, targetType: "user", targetId }).catch(console.error)
      return { ok: false, error: { code: e.code, message: "Không tự thay đổi tài khoản của chính mình — nhờ Admin khác" } }
    }
    return fail(e)
  }
}

const uuid = z.string().uuid()

const createSchema = z.object({
  email: z.string().max(254), fullName: z.string().max(200), employeeCode: z.string().max(100).nullable(), password: z.string().max(128),
})
/** API-073 createUser — HR / Admin tạo tài khoản (FR-055). */
export async function createUser(input: z.input<typeof createSchema>): Promise<FieldResult<{ id: string }>> {
  const actor = await requirePermission("user.create")
  const v = createSchema.safeParse(input)
  if (!v.success) return invalid()
  return run(actor, "user.create", undefined, () => withTransaction((tx) => accounts.createUser(tx, actor, v.data)))
}

/** API-074 resetPassword — Admin (`user.manage`). */
export async function resetPassword(input: { userId: string; password: string }): Promise<FieldResult<{ ok: true }>> {
  const actor = await requirePermission("user.manage")
  const v = z.object({ userId: uuid, password: z.string().max(128) }).safeParse(input)
  if (!v.success) return invalid()
  return run(actor, "user.password.reset", v.data.userId, async () => {
    await withTransaction((tx) => accounts.resetPassword(tx, actor, v.data))
    return { ok: true as const }
  })
}

/** API-075 setUserDisabled — Admin khoá / mở tài khoản. */
export async function setUserDisabled(input: { userId: string; disabled: boolean }): Promise<FieldResult<{ ok: true }>> {
  const actor = await requirePermission("user.manage")
  const v = z.object({ userId: uuid, disabled: z.boolean() }).safeParse(input)
  if (!v.success) return invalid()
  return run(actor, v.data.disabled ? "user.disable" : "user.enable", v.data.userId, async () => {
    await withTransaction((tx) => accounts.setUserDisabled(tx, actor, v.data))
    return { ok: true as const }
  })
}

/** API-003 setUserRoles — FR-002, PER-014. */
export async function setUserRoles(input: { userId: string; roleIds: string[] }): Promise<FieldResult<{ roles: string[] }>> {
  const actor = await requirePermission("user_roles.manage")
  const v = z.object({ userId: uuid, roleIds: z.array(uuid).max(20) }).safeParse(input)
  if (!v.success) return invalid()
  return run(actor, "user.roles", v.data.userId, () => withTransaction((tx) => accounts.setUserRoles(tx, actor, v.data)))
}

const roleSchema = z.object({
  id: uuid.optional(), code: z.string().max(40).optional(), name: z.string().max(100), description: z.string().max(300).nullable(),
  permissions: z.array(z.string().max(60)).max(100),
})
/** API-076 saveRole — Admin (`roles.manage`, FR-056). */
export async function saveRole(input: z.input<typeof roleSchema>): Promise<FieldResult<{ id: string }>> {
  const actor = await requirePermission("roles.manage")
  const v = roleSchema.safeParse(input)
  if (!v.success) return invalid()
  return run(actor, "role.save", undefined, () => withTransaction((tx) => accounts.saveRole(tx, actor, v.data)))
}

/** API-077 deleteRole. */
export async function deleteRole(input: { id: string }): Promise<FieldResult<{ ok: true }>> {
  const actor = await requirePermission("roles.manage")
  const v = z.object({ id: uuid }).safeParse(input)
  if (!v.success) return invalid()
  return run(actor, "role.delete", undefined, async () => {
    await withTransaction((tx) => accounts.deleteRole(tx, actor, v.data.id))
    return { ok: true as const }
  })
}
