import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { listItems } from "@/features/solace/catalog"
import { SolaceCatalog } from "@/features/solace/components/solace-catalog"
import { VoucherCard } from "@/features/solace/components/voucher-card"
import { DAILY_LIMIT, expireStale, myVouchers, pointsOf } from "@/features/solace/redemptions"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.solace!
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-010 — Đổi quà Solace (UC-018 · FR-039, FR-040; BR-029; API-049, API-051). Khả dụng = số dư − điểm đang giữ; phiếu
 * hôm nay ở trên (đang giữ có QR đếm ngược), danh mục ở dưới.
 */
export default async function SolacePage() {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  await expireStale(db, user.id) // phiếu quá hạn đánh dấu khi gặp (§2.3 FR-040)
  const [points, items, vouchers] = await Promise.all([pointsOf(db, user.id), listItems(db, today), myVouchers(db, user.id, today)])
  const used = vouchers.filter((v) => v.status === "HELD" || v.status === "DELIVERED").length
  const remaining = Math.max(0, DAILY_LIMIT - used)
  const active = vouchers.filter((v) => v.status === "HELD")
  const done = vouchers.filter((v) => v.status !== "HELD")

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/rewards" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về Thành tích">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
      </div>

      <Card>
        <CardContent className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Điểm khả dụng</p>
            <p className="text-[40px] leading-none font-extrabold tracking-tight text-reward tabular-nums">{points.available}</p>
            {points.held > 0 && <p className="mt-1 text-xs text-muted-foreground">Số dư {points.balance} · đang giữ {points.held}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Hôm nay</p>
            <p className="text-lg font-bold tabular-nums">
              {used}/{DAILY_LIMIT} <span className="text-sm font-normal text-muted-foreground">món</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {active.map((v) => (
        <VoucherCard key={v.id} voucher={v} />
      ))}
      {done.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Phiếu hôm nay</h2>
          {done.map((v) => (
            <VoucherCard key={v.id} voucher={v} canRedo={remaining > 0} />
          ))}
        </div>
      )}

      <SolaceCatalog items={items} available={points.available} remainingToday={remaining} />
    </>
  )
}
