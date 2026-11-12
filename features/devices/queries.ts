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
