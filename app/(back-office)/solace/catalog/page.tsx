import type { Metadata } from "next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { listItems, vndPerPoint } from "@/features/solace/catalog"
import { AvailabilityList } from "@/features/solace/components/availability-list"
import { ItemManager } from "@/features/solace/components/item-manager"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = findBackOfficeScreen("/solace/catalog")
export const metadata: Metadata = { title: screen.title }

/** SCR-021 — Nhân viên Solace: danh mục món (PO đổi 16/11/2026) (UC-018 · FR-039; API-047, API-048; PER-017). */
export default async function SolaceCatalogPage() {
  await requirePermission("solace.catalog")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const [items, rate] = await Promise.all([listItems(db, today, { all: true }), vndPerPoint(db, today)])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">
          {items.filter((i) => i.active).length} món đang hiện · giá điểm tính tự động theo giá bán (1 điểm ≈ {rate} đ). Món đã có phiếu thì ẩn thay vì xoá.
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Danh mục</CardTitle>
          </CardHeader>
          <CardContent>
            <ItemManager items={items} vndPerPoint={rate} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Còn / Tạm hết</CardTitle>
            <CardDescription>Cũng đổi được ở màn hình Xác nhận phiếu.</CardDescription>
          </CardHeader>
          <CardContent>
            <AvailabilityList items={items} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
