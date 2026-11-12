"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireRole } from "@/lib/auth"
import { db } from "@/lib/db"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import type { Role } from "@/lib/generated/prisma/client"
import { assertNotSelf } from "@/lib/rbac"
import { withTransaction } from "@/lib/transaction"

const ASSIGNABLE: Role[] = ["HR", "ADMIN", "SOLACE_STAFF"]

const schema = z.object({
  userId: z.string().uuid(),
  roles: z.array(z.enum(["HR", "ADMIN", "SOLACE_STAFF"])),
})

/**
 * API-003 setUserRoles — FR-002, PER-014. Admin không tự đổi vai trò của mình (BR-001).
 * Nhật ký thao tác (FR-004) được thêm ở M0-07.
 */
export async function setUserRoles(input: { userId: string; roles: string[] }): Promise<ActionResult<{ roles: Role[] }>> {
  try {
    const actor = await requireRole("ADMIN")
    const { userId, roles } = schema.parse(input)
    assertNotSelf(actor, userId)
    await withTransaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId } })
      if (!target) throw new AppError("NOT_FOUND", "Không tìm thấy")
      await tx.userRole.deleteMany({ where: { userId, role: { in: ASSIGNABLE.filter((r) => !roles.includes(r)) } } })
      await tx.userRole.createMany({ data: roles.map((role) => ({ userId, role })), skipDuplicates: true })
    })
    revalidatePath("/admin/users")
    return { ok: true, data: { roles } }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-002 listUsers — FR-002 (dùng ở SCR-018). */
export async function listUsers() {
  await requireRole("ADMIN")
  return db.user.findMany({ include: { roles: true }, orderBy: { fullName: "asc" }, take: 200 })
}
