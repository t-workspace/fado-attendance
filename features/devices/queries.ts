import "server-only"
import { db } from "@/lib/db"

/** SCR-004 — thiết bị của chính mình (PER-002 Owner), mới nhất trước. */
export function listMyDevices(userId: string) {
  return db.device.findMany({
    where: { userId },
    select: { id: true, label: true, status: true, createdAt: true, reviewedAt: true, reviewNote: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  })
}

export type MyDevice = Awaited<ReturnType<typeof listMyDevices>>[number]

export const REVIEW_PAGE_SIZE = 20

/** API-008 listDevices — SCR-011 (PER-003). Chờ duyệt: cũ nhất trước (STYLE_DESIGN §6 hàng chờ HR). */
export async function listDevicesForReview(status: "PENDING" | "ACTIVE", page: number) {
  const where = { status }
  const [items, total] = await Promise.all([
    db.device.findMany({
      where,
      select: {
        id: true, label: true, status: true, userAgent: true, backupEligible: true, createdAt: true, reviewedAt: true,
        user: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { fullName: true } },
      },
      orderBy: status === "PENDING" ? { createdAt: "asc" } : { reviewedAt: "desc" },
      skip: (page - 1) * REVIEW_PAGE_SIZE,
      take: REVIEW_PAGE_SIZE,
    }),
    db.device.count({ where }),
  ])
  return { items, total }
}

export type ReviewDevice = Awaited<ReturnType<typeof listDevicesForReview>>["items"][number]

/** Số đếm hàng chờ trên menu HR (STYLE_DESIGN §6). */
export function countPendingDevices() {
  return db.device.count({ where: { status: "PENDING" } })
}

/** SCR-011 tab Ngoại lệ — ngoại lệ đang hiệu lực (BR-018), sắp hết hạn trước. */
export function listActiveDeviceExceptions() {
  const now = new Date()
  return db.deviceException.findMany({
    where: { revokedAt: null, validFrom: { lte: now }, validTo: { gt: now } },
    select: {
      id: true, validFrom: true, validTo: true, reason: true,
      user: { select: { id: true, fullName: true, email: true } },
      grantedBy: { select: { fullName: true } },
    },
    orderBy: { validTo: "asc" },
  })
}

export type ActiveDeviceException = Awaited<ReturnType<typeof listActiveDeviceExceptions>>[number]

/** Danh sách chọn người để bật ngoại lệ (người có chấm công). */
export function listAttendanceUsers() {
  return db.user.findMany({
    where: { attendanceExempt: false },
    select: { id: true, fullName: true, email: true },
    orderBy: { fullName: "asc" },
    take: 500,
  })
}
