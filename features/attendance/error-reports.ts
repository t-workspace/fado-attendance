import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Prisma } from "@/lib/generated/prisma/client"
import type { Tx } from "@/lib/transaction"
import { PAGE_SIZE } from "@/lib/pagination"

/**
 * MOD-02 — báo lỗi chấm công (FR-029; API-027, API-028; PER-020). Nhân viên gửi mô tả + ảnh chụp thông tin thiết bị
 * và mã lỗi cuối cùng app giữ trên máy; HR xem trong SCR-014 và đánh dấu đã xử lý. (Telegram cho HR: M8.)
 */

type Client = Tx | typeof db
type Actor = { id: string }

/** Chống gửi dồn: tối đa 10 báo lỗi / người / 24 giờ [Giả định]. */
export const MAX_REPORTS_PER_DAY = 10

export type ErrorReportInput = { message: string; lastErrorCode?: string | null; clientInfo?: Record<string, string | number | boolean | null> }

export async function submitErrorReport(tx: Tx, actor: Actor, input: ErrorReportInput) {
  const message = input.message.trim()
  if (!message) throw new AppError("VALIDATION_ERROR", "Vui lòng mô tả lỗi bạn gặp")
  const recent = await tx.errorReport.count({ where: { userId: actor.id, createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } } })
  if (recent >= MAX_REPORTS_PER_DAY) throw new AppError("RATE_LIMITED", "Bạn đã gửi nhiều báo lỗi hôm nay — HR sẽ liên hệ lại")
  const row = await tx.errorReport.create({
    data: {
      userId: actor.id, message, lastErrorCode: input.lastErrorCode?.slice(0, 100) || null,
      clientInfo: (input.clientInfo ?? {}) as Prisma.InputJsonObject,
    },
    select: { id: true },
  })
  return row
}

export async function markErrorReportHandled(tx: Tx, actor: Actor, id: string) {
  const { count } = await tx.errorReport.updateMany({ where: { id, handledAt: null }, data: { handledAt: new Date(), handledById: actor.id } })
  if (count !== 1) throw new AppError("INVALID_STATE", "Báo lỗi đã được xử lý hoặc không còn — tải lại trang")
  await writeAudit(tx, { actorId: actor.id, action: "error_report.handle", targetType: "error_report", targetId: id, after: { handled: true } })
  return { handled: true }
}

/** API-028 listErrorReports — theo tab (chưa xử lý / đã xử lý), mới nhất trước, 20 dòng / trang (lib/pagination.ts). */
export async function listErrorReports(client: Client, handled: boolean, page = 1) {
  return client.errorReport.findMany({
    where: { handledAt: handled ? { not: null } : null },
    orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE.table, take: PAGE_SIZE.table,
    select: {
      id: true, message: true, lastErrorCode: true, clientInfo: true, createdAt: true, handledAt: true,
      user: { select: { id: true, fullName: true, email: true } }, handledBy: { select: { fullName: true } },
    },
  })
}

export const countOpenErrorReports = (client: Client) => client.errorReport.count({ where: { handledAt: null } })

/** Số báo lỗi theo tab (phân trang). */
export const countErrorReports = (client: Client, handled: boolean) =>
  client.errorReport.count({ where: { handledAt: handled ? { not: null } : null } })
