"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { AppError, FieldError, toActionError, type ActionResult } from "@/lib/errors"
import { withTransaction, type Tx } from "@/lib/transaction"
import * as employees from "./employees"

/** MOD-00 — server action SCR-024, SCR-025 (API-058 → API-064; PER-022 `employee.manage`). Quyền kiểm ở server. */

type FieldResult<T> = ActionResult<T> & { field?: string }
const fail = (e: unknown): FieldResult<never> =>
  e instanceof FieldError ? { ok: false, error: { code: e.code, message: e.message }, field: e.field } : toActionError(e)
const invalid = (): FieldResult<never> => ({ ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } })

function revalidate() {
  for (const p of ["/", "/hr/employees", "/hr/organization", "/team/requests", "/requests", "/hr/timesheet", "/me", "/me/device", "/hr/devices"]) revalidatePath(p)
}

const uuid = z.string().uuid()
const employeeSchema = z.object({
  userId: uuid,
  companyId: uuid.nullable(),
  departmentId: uuid.nullable(),
  positionId: uuid.nullable(),
  managerId: uuid.nullable(),
  employeeCode: z.string().max(100).nullable(),
  attendanceExempt: z.boolean().optional(),
  complete: z.boolean().optional(),
})

/** API-058 updateEmployee — FR-048, BR-034, BR-035, BR-001. Lần tự sửa bị chặn → ghi nhật ký sau rollback. */
export async function updateEmployee(input: z.input<typeof employeeSchema>): Promise<FieldResult<{ onboarded: boolean }>> {
  const actor = await requirePermission("employee.manage")
  const v = employeeSchema.safeParse(input)
  if (!v.success) return invalid()
  try {
    const data = await withTransaction((tx) => employees.updateEmployee(tx, actor, v.data))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: "user.employee.denied", targetType: "user", targetId: v.data.userId }).catch(console.error)
      return { ok: false, error: { code: e.code, message: "Không tự onboarding / sửa thông tin của chính mình — nhờ HR khác" } }
    }
    return fail(e)
  }
}

/** Chạy một thao tác danh mục trong transaction, trả lỗi theo ô. */
async function catalog<T>(fn: (tx: Tx, actor: { id: string }) => Promise<T>): Promise<FieldResult<T>> {
  const actor = await requirePermission("employee.manage")
  try {
    const data = await withTransaction((tx) => fn(tx, actor))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    return fail(e)
  }
}

const nameSchema = z.object({ id: uuid.optional(), name: z.string().max(200) })
const departmentSchema = z.object({ id: uuid.optional(), companyId: uuid, name: z.string().max(200), headId: uuid.nullable() })
const idOnly = z.object({ id: uuid })

/** API-059 upsertPosition. */
export async function upsertPosition(input: z.input<typeof nameSchema>) {
  const v = nameSchema.safeParse(input)
  return v.success ? catalog(async (tx, a) => ({ id: (await employees.upsertPosition(tx, a, v.data)).id })) : invalid()
}
/** API-060 deletePosition. */
export async function deletePosition(input: { id: string }) {
  const v = idOnly.safeParse(input)
  return v.success ? catalog(async (tx, a) => (await employees.deletePosition(tx, a, v.data.id), { id: v.data.id })) : invalid()
}
/** API-061 upsertCompany. */
export async function upsertCompany(input: z.input<typeof nameSchema>) {
  const v = nameSchema.safeParse(input)
  return v.success ? catalog(async (tx, a) => ({ id: (await employees.upsertCompany(tx, a, v.data)).id })) : invalid()
}
/** API-062 deleteCompany. */
export async function deleteCompany(input: { id: string }) {
  const v = idOnly.safeParse(input)
  return v.success ? catalog(async (tx, a) => (await employees.deleteCompany(tx, a, v.data.id), { id: v.data.id })) : invalid()
}
/** API-063 upsertDepartment. */
export async function upsertDepartment(input: z.input<typeof departmentSchema>) {
  const v = departmentSchema.safeParse(input)
  return v.success ? catalog(async (tx, a) => ({ id: (await employees.upsertDepartment(tx, a, v.data)).id })) : invalid()
}
/** API-064 deleteDepartment. */
export async function deleteDepartment(input: { id: string }) {
  const v = idOnly.safeParse(input)
  return v.success ? catalog(async (tx, a) => (await employees.deleteDepartment(tx, a, v.data.id), { id: v.data.id })) : invalid()
}
