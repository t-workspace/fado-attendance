import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { Pagination } from "@/components/pagination"
import { TicketCard, TicketWatcher } from "@/features/solace/components/ticket-ui"
import { myTickets, type TicketStatus } from "@/features/solace/tickets"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { clampPage, PAGE_SIZE, pageCount, pageHref, pageParam } from "@/lib/pagination"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Lịch sử đổi điểm" }

const FILTERS: { key: TicketStatus | "ALL"; label: string }[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "PENDING", label: "Chờ xác nhận" },
  { key: "CONFIRMED", label: "Đã xác nhận" },
  { key: "REJECTED", label: "Từ chối" },
  { key: "CANCELLED", label: "Đã huỷ" },
]

/** Lịch sử đổi điểm của chính mình (UC-018): mọi Ticket, lọc theo trạng thái, phân trang; tự làm mới khi trạng thái đổi. */
export default async function HistoryPage({ searchParams }: PageProps<"/rewards/solace/history">) {
  const user = await requireUser()
  const sp = await searchParams
  const status = FILTERS.find((f) => f.key === sp.status)?.key
  const filter = status && status !== "ALL" ? status : undefined
  const size = PAGE_SIZE.mobile
  const { total } = await myTickets(db, user.id, { status: filter, take: 1 })
  const page = clampPage(pageParam(sp.page), total, size)
  const { items } = await myTickets(db, user.id, { status: filter, skip: (page - 1) * size, take: size })
  const href = (s: string | undefined) => pageHref("/rewards/solace/history", s && s !== "ALL" ? { status: s } : {}, 1)

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/rewards/solace" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về Đổi điểm">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold tracking-tight">Lịch sử đổi điểm</h1>
      </div>
      <TicketWatcher tickets={items} mode="employee" />

      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Lọc theo trạng thái">
        {FILTERS.map((f) => {
          const on = (status ?? "ALL") === f.key
          return (
            <Link
              key={f.key}
              href={href(f.key)}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap",
                on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
            </Link>
          )
        })}
      </nav>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Chưa có yêu cầu đổi điểm nào.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((t) => (
            <TicketCard key={t.id} ticket={t} />
          ))}
        </div>
      )}
      <Pagination
        page={page}
        pages={pageCount(total, size)}
        total={total}
        pageSize={size}
        href={(p) => pageHref("/rewards/solace/history", { ...(filter ? { status: filter } : {}) }, p)}
        label="Trang lịch sử đổi điểm"
        unit="yêu cầu"
        hideSingle
      />
    </>
  )
}
