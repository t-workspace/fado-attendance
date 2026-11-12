import "server-only"
import type { Prisma } from "@/lib/generated/prisma/client"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"

export type AuditEntry = {
  actorId: string | null
  /** `<đối tượng>.<hành động>`, VD "device.approve"; lần thử bị BR-001 chặn thêm hậu tố ".denied" */
  action: string
  targetType?: string
  targetId?: string
  before?: Prisma.InputJsonValue
  after?: Prisma.InputJsonValue
  reason?: string | null
}

/**
 * FR-004 — ghi nhật ký thao tác (bảng chỉ thêm, ADR-014). Gọi trong cùng transaction với thay đổi;
 * lần thử bị chặn (BR-001) ghi bằng `db` sau khi transaction chính đã rollback.
 */
export async function writeAudit(client: Tx | typeof db, e: AuditEntry) {
  await client.auditLog.create({
    data: {
      actorId: e.actorId,
      action: e.action,
      targetType: e.targetType,
      targetId: e.targetId,
      before: e.before,
      after: e.after,
      reason: e.reason ?? null,
    },
  })
}
