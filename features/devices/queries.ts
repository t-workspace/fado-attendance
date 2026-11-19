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
  const [rows, total] = await Promise.all([
    db.device.findMany({
      where,
      select: {
        id: true, label: true, status: true, userAgent: true, backupEligible: true, createdAt: true, reviewedAt: true, devicePublicKey: true,
        user: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { fullName: true } },
      },
      orderBy: status === "PENDING" ? { createdAt: "asc" } : { reviewedAt: "desc" },
      skip: (page - 1) * REVIEW_PAGE_SIZE,
      take: REVIEW_PAGE_SIZE,
    }),
    db.device.count({ where }),
  ])
  const items = await withSharedOwners(rows)
  return { items, total }
}

type JwkLike = { x?: unknown; y?: unknown } | null

/**
 * Cảnh báo cho HR: máy (khóa thiết bị của trình duyệt) từng đăng ký cho người khác — kể cả đã thu hồi (chuyển máy hợp lệ
 * thì HR tự quyết). `sharedWith` = tên những người khác có thiết bị cùng khóa.
 */
async function withSharedOwners<T extends { id: string; user: { id: string }; devicePublicKey: unknown }>(rows: T[]) {
  const keyOf = (r: T) => {
    const k = r.devicePublicKey as JwkLike
    return k && typeof k.x === "string" && typeof k.y === "string" ? { x: k.x, y: k.y } : null
  }
  const keys = rows.map(keyOf).filter((k): k is { x: string; y: string } => !!k)
  const others = keys.length
    ? await db.device.findMany({
        where: { OR: keys.map((k) => ({ AND: [{ devicePublicKey: { path: ["x"], equals: k.x } }, { devicePublicKey: { path: ["y"], equals: k.y } }] })) },
        select: { userId: true, devicePublicKey: true, user: { select: { fullName: true } } },
      })
    : []
  return rows.map(({ devicePublicKey: _drop, ...r }) => {
    const k = keyOf({ ...r, devicePublicKey: _drop } as T)
    const names = k
      ? [...new Set(others.filter((o) => o.userId !== r.user.id && (o.devicePublicKey as JwkLike)?.x === k.x && (o.devicePublicKey as JwkLike)?.y === k.y).map((o) => o.user.fullName))]
      : []
    return { ...r, sharedWith: names }
  })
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
