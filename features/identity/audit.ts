import "server-only"
import { db } from "@/lib/db"
import type { Prisma } from "@/lib/generated/prisma/client"
import { startOfLocalDay } from "@/lib/time"
import type { Tx } from "@/lib/transaction"

export const AUDIT_PAGE_SIZE = 20

/** Nhóm thao tác để lọc (tiền tố của `action`). */
export const AUDIT_GROUPS = {
  device: "Thiết bị",
  device_exception: "Ngoại lệ thiết bị",
  user: "Người dùng & vai trò",
  office_network: "Cấu hình mạng văn phòng",
  calendar_day: "Lịch làm việc",
  greeting: "Lời chúc",
  reward_rule_set: "Quy tắc điểm",
  point: "Điểm thưởng",
  policy_version: "Ban hành nội quy",
  policy: "Đồng ý nội quy",
} as const
export type AuditGroup = keyof typeof AUDIT_GROUPS

export type AuditFilter = { personId?: string; group?: AuditGroup; from?: string; to?: string; page: number }

/**
 * API-005 listAuditLogs — FR-004, PER-016 (chỉ đọc; không có thao tác sửa / xoá — AC-008).
 * Lọc theo "người" = người làm HOẶC người bị tác động (chủ thiết bị, chủ ngoại lệ, người được đổi vai trò) — AC-007.
 * Ngày lọc theo giờ VN (BR-031).
 */
export async function listAuditLogs(f: AuditFilter, timeZone: string, client: Tx | typeof db = db) {
  const and: Prisma.AuditLogWhereInput[] = []
  if (f.personId) {
    const [devices, exceptions] = await Promise.all([
      client.device.findMany({ where: { userId: f.personId }, select: { id: true } }),
      client.deviceException.findMany({ where: { userId: f.personId }, select: { id: true } }),
    ])
    and.push({
      OR: [
        { actorId: f.personId },
        { targetType: "user", targetId: f.personId },
        { targetType: "device", targetId: { in: devices.map((d) => d.id) } },
        { targetType: "device_exception", targetId: { in: exceptions.map((e) => e.id) } },
      ],
    })
  }
  if (f.group) and.push({ action: { startsWith: `${f.group}.` } })
  const from = f.from ? startOfLocalDay(f.from, timeZone) : null
  const toStart = f.to ? startOfLocalDay(f.to, timeZone) : null
  if (from) and.push({ createdAt: { gte: from } })
  if (toStart) and.push({ createdAt: { lt: new Date(toStart.getTime() + 86_400_000) } })

  const where: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {}
  const [items, total] = await Promise.all([
    client.auditLog.findMany({
      where,
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
    client.auditLog.count({ where }),
  ])

  // Tên người bị tác động cho từng dòng
  const ids = (type: string) => [...new Set(items.filter((i) => i.targetType === type && i.targetId).map((i) => i.targetId!))]
  const [devices, exceptions, users] = await Promise.all([
    client.device.findMany({ where: { id: { in: ids("device") } }, select: { id: true, label: true, user: { select: { fullName: true } } } }),
    client.deviceException.findMany({ where: { id: { in: ids("device_exception") } }, select: { id: true, user: { select: { fullName: true } } } }),
    client.user.findMany({ where: { id: { in: ids("user") } }, select: { id: true, fullName: true } }),
  ])
  const subject = new Map<string, string>([
    ...devices.map((d) => [d.id, `${d.user.fullName} · ${d.label}`] as const),
    ...exceptions.map((e) => [e.id, e.user.fullName] as const),
    ...users.map((u) => [u.id, u.fullName] as const),
  ])

  return {
    total,
    items: items.map((i) => ({ ...i, subject: i.targetId ? (subject.get(i.targetId) ?? null) : null })),
  }
}

export type AuditRow = Awaited<ReturnType<typeof listAuditLogs>>["items"][number]
