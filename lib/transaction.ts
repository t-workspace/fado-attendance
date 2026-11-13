import "server-only"
import { Prisma } from "@/lib/generated/prisma/client"
import { db } from "@/lib/db"

export type Tx = Prisma.TransactionClient

/**
 * Chạy fn trong một transaction (SYSTEM_DESIGN.md §4.8). Serializable thì tự thử lại khi xung đột tuần tự hoá (P2034).
 * Không gọi dịch vụ bên ngoài (S3, Telegram) bên trong fn — làm trước hoặc sau commit.
 */
export async function withTransaction<T>(
  fn: (tx: Tx) => Promise<T>,
  opts: { isolationLevel?: Prisma.TransactionIsolationLevel; retries?: number; timeout?: number } = {},
): Promise<T> {
  const { isolationLevel = Prisma.TransactionIsolationLevel.ReadCommitted, retries = 3, timeout = 10_000 } = opts
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(fn, { isolationLevel, maxWait: 5_000, timeout })
    } catch (e) {
      const retryable = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034"
      if (!retryable || attempt >= retries) throw e
    }
  }
}

/** Mutex theo người dùng cho mọi ghi điểm / tạo phiếu (ADR-008). */
export async function lockUser(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`
}
