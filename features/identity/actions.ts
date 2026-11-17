"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import type { Role } from "@/lib/generated/prisma/client"
import { ASSIGNABLE_ROLES, assertNotSelf } from "@/lib/rbac"
import { withTransaction } from "@/lib/transaction"

const ASSIGNABLE: Role[] = [...ASSIGNABLE_ROLES]

const schema = z.object({
  userId: z.string().uuid(),
  roles: z.array(z.enum(ASSIGNABLE_ROLES)),
})

/**
 * API-003 setUserRoles — FR-002, PER-014. Admin không tự đổi vai trò của mình (BR-001); ghi nhật ký (FR-004).
 * Thêm / gỡ BOD → trigger `user_roles_sync_bod` đặt `users.attendance_exempt` trong cùng transaction (ADR-016).
 */
export async function setUserRoles(input: { userId: string; roles: string[] }): Promise<ActionResult<{ roles: Role[] }>> {
  const actor = await requirePermission("user_roles.manage") // redirect phải nằm ngoài try (Next.js)
  try {
    const { userId, roles } = schema.parse(input)
    try {
      assertNotSelf(actor, userId)
    } catch (e) {
      await writeAudit(db, { actorId: actor.id, action: "user.roles.denied", targetType: "user", targetId: userId }).catch(console.error)
      throw e
    }
    await withTransaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId }, include: { roles: true } })
      if (!target) throw new AppError("NOT_FOUND", "Không tìm thấy")
      const before = target.roles.map((r) => r.role).sort()
      await tx.userRole.deleteMany({ where: { userId, role: { in: ASSIGNABLE.filter((r) => !roles.includes(r)) } } })
      await tx.userRole.createMany({ data: roles.map((role) => ({ userId, role })), skipDuplicates: true })
      const after = [...roles].sort()
      if (before.join() !== after.join()) {
        await writeAudit(tx, { actorId: actor.id, action: "user.roles", targetType: "user", targetId: userId, before: { roles: before }, after: { roles: after } })
      }
    })
    revalidatePath("/admin/users")
    revalidatePath("/hr/employees")
    revalidatePath("/hr/timesheet")
    return { ok: true, data: { roles } }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-002 listUsers — FR-002 (dùng ở SCR-018). */
export async function listUsers() {
  await requirePermission("user_roles.manage")
  return db.user.findMany({ include: { roles: true }, orderBy: { fullName: "asc" } }) // phân trang ở SCR-018 (lib/pagination.ts)
}
