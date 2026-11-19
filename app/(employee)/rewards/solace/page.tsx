import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, History } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { listItems } from "@/features/solace/catalog"
import { SolaceCatalog } from "@/features/solace/components/solace-catalog"
import { TicketCard, TicketWatcher } from "@/features/solace/components/ticket-ui"
import { expireStale, pointsOf } from "@/features/solace/redemptions"
import { myTickets } from "@/features/solace/tickets"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.solace!
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-010 — Đổi điểm nhận đồ ăn, thức uống tại quầy Solace (UC-018 · FR-039, FR-040). Khả dụng = số dư − điểm các yêu cầu
 * đang chờ; yêu cầu (Ticket) đang chờ ở trên — tự làm mới khi Solace xử lý; danh mục chọn món + số lượng ở dưới.
 */
export default async function SolacePage() {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  await expireStale(db, user.id) // phiếu QR cũ (nếu còn) quá hạn thì đánh dấu khi gặp
  const [points, items, pending, recent] = await Promise.all([
    pointsOf(db, user.id),
    listItems(db, today),
    myTickets(db, user.id, { status: "PENDING" }),
    myTickets(db, user.id, { take: 5 }),
  ])
  const watched = [...new Map([...pending.items, ...recent.items].map((t) => [t.id, t])).values()]

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/rewards" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về Thành tích">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="flex-1 text-lg font-bold tracking-tight">{screen.title}</h1>
        <Link href="/rewards/solace/history" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <History aria-hidden /> Lịch sử
        </Link>
      </div>
      <TicketWatcher tickets={watched} mode="employee" />

      <Card>
        <CardContent className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Điểm khả dụng</p>
            <p className="text-[40px] leading-none font-extrabold tracking-tight text-reward tabular-nums">{points.available}</p>
            {points.held > 0 && <p className="mt-1 text-xs text-muted-foreground">Số dư {points.balance} · đang giữ {points.held}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Chờ xác nhận</p>
            <p className="text-lg font-bold tabular-nums">{pending.total}</p>
          </div>
        </CardContent>
      </Card>

      {pending.items.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Yêu cầu đang chờ Solace</h2>
          {pending.items.map((t) => (
            <TicketCard key={t.id} ticket={t} />
          ))}
        </div>
      )}

      <SolaceCatalog items={items} available={points.available} />
    </>
  )
}
