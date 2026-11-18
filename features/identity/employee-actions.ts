"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { AppError, FieldError, toActionError, type ActionResult } from "@/lib/errors"
import { withTransaction, type Tx } from "@/lib/transaction"
import * as employees from "./employees"

/** MOD-00 — server action SCR-024, SCR-025 (API-058 → API-064, API-069, API-078, API-079; PER-022 `employee.manage`). Quyền kiểm ở server. */

type FieldResult<T> = ActionResult<T> & { field?: string }
const fail = (e: unknown): FieldResult<never> =>
  e instanceof FieldError ? { ok: false, error: { code: e.code, message: e.message }, field: e.field } : toActionError(e)
const invalid = (): FieldResult<never> => ({ ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } })

function revalidate() {
  for (const p of ["/", "/hr/employees", "/hr/organization", "/team/requests", "/requests", "/hr/timesheet", "/me", "/me/work", "/me/device", "/hr/devices"]) revalidatePath(p)
}

const uuid = z.string().uuid()

/** Chạy thao tác của HR trên một nhân viên; tự sửa mình (BR-001) → nhật ký ".denied" sau rollback. */
async function onEmployee<T>(action: string, userId: string | undefined, fn: (tx: Tx, actor: { id: string }) => Promise<T>): Promise<FieldResult<T>> {
  const actor = await requirePermission("employee.manage")
  try {
    const data = await withTransaction((tx) => fn(tx, actor))
    revalidate()
    return { ok: true, data }
  } catch (e) {
    if (e instanceof AppError && e.code === "SELF_ACTION_FORBIDDEN") {
      await writeAudit(db, { actorId: actor.id, action: `${action}.denied`, targetType: "user", targetId: userId }).catch(console.error)
      return { ok: false, error: { code: e.code, message: "Không tự onboarding / sửa thông tin của chính mình — nhờ HR khác" } }
    }
    return fail(e)
  }
}

const employeeSchema = z.object({
  userId: uuid,
  employeeCode: z.string().max(100).nullable(),
  attendanceExempt: z.boolean().optional(),
  complete: z.boolean().optional(),
})

/** API-058 updateEmployee — FR-048, BR-035, BR-001. */
export async function updateEmployee(input: z.input<typeof employeeSchema>): Promise<FieldResult<{ onboarded: boolean }>> {
  const v = employeeSchema.safeParse(input)
  if (!v.success) return invalid()
  return onEmployee("user.employee", v.data.userId, (tx, a) => employees.updateEmployee(tx, a, v.data))
}

const assignmentSchema = z.object({
  id: uuid.optional(),
  userId: uuid,
  companyId: uuid,
  departmentId: uuid.nullable(),
  positionId: uuid.nullable(),
  managerId: uuid.nullable(),
  workLocationId: uuid.nullable(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "PROBATION", "INTERN", "CONTRACTOR"]),
  startDate: z.string().max(10).nullable(),
  isPrimary: z.boolean(),
})

/** API-069 saveAssignment — ADR-020. */
export async function saveAssignment(input: z.input<typeof assignmentSchema>): Promise<FieldResult<{ id: string }>> {
  const v = assignmentSchema.safeParse(input)
  if (!v.success) return invalid()
  return onEmployee("assignment.save", v.data.userId, (tx, a) => employees.saveAssignment(tx, a, v.data))
}

/** API-078 deleteAssignment. */
export async function deleteAssignment(input: { id: string }): Promise<FieldResult<{ id: string }>> {
  const v = z.object({ id: uuid }).safeParse(input)
  if (!v.success) return invalid()
  return onEmployee("assignment.delete", undefined, async (tx, a) => (await employees.deleteAssignment(tx, a, v.data.id), { id: v.data.id }))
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
const companySchema = nameSchema.extend({ parentId: uuid.nullable().optional() })
const departmentSchema = z.object({ id: uuid.optional(), companyId: uuid, name: z.string().max(200), headId: uuid.nullable(), parentId: uuid.nullable().optional() })
const locationSchema = nameSchema.extend({ address: z.string().max(300).nullable() })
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
export async function upsertCompany(input: z.input<typeof companySchema>) {
  const v = companySchema.safeParse(input)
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
/** Nơi làm việc. */
export async function upsertWorkLocation(input: z.input<typeof locationSchema>) {
  const v = locationSchema.safeParse(input)
  return v.success ? catalog(async (tx, a) => ({ id: (await employees.upsertWorkLocation(tx, a, v.data)).id })) : invalid()
}
export async function deleteWorkLocation(input: { id: string }) {
  const v = idOnly.safeParse(input)
  return v.success ? catalog(async (tx, a) => (await employees.deleteWorkLocation(tx, a, v.data.id), { id: v.data.id })) : invalid()
}
