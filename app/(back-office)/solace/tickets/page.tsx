import type { Metadata } from "next"
import Link from "next/link"
import { Search } from "lucide-react"
import { Pagination } from "@/components/pagination"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TicketBoard } from "@/features/solace/components/ticket-board"
import { TicketWatcher } from "@/features/solace/components/ticket-ui"
import { listTickets, ticketCounts, type TicketStatus } from "@/features/solace/tickets"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { findBackOfficeScreen } from "@/lib/navigation"
import { clampPage, PAGE_SIZE, pageCount, pageHref, pageParam } from "@/lib/pagination"
import { cn } from "@/lib/utils"

const screen = findBackOfficeScreen("/solace/tickets")
export const metadata: Metadata = { title: screen.title }

const TABS: { key: string; status: TicketStatus; label: string }[] = [
  { key: "pending", status: "PENDING", label: "Chờ xác nhận" },
  { key: "confirmed", status: "CONFIRMED", label: "Đã xác nhận" },
  { key: "rejected", status: "REJECTED", label: "Đã từ chối" },
]

/**
 * SCR-032 — Quản lý đơn đổi điểm (Nhân viên Solace): ba danh sách Chờ xác nhận / Đã xác nhận / Đã từ chối, tìm theo mã
 * Ticket hoặc tên nhân viên. Ticket mới của nhân viên tự hiện ở "Chờ xác nhận" (làm mới mỗi 5 giây).
 */
export default async function TicketsPage({ searchParams }: PageProps<"/solace/tickets">) {
  await requirePermission("solace.counter")
  const sp = await searchParams
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0]!
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 40)
  const size = PAGE_SIZE.table
  const counts = await ticketCounts(db)
  const { total } = await listTickets(db, { status: tab.status, q, take: 1 })
  const page = clampPage(pageParam(sp.page), total, size)
  const { items } = await listTickets(db, { status: tab.status, q, skip: (page - 1) * size, take: size })
  const params = { tab: tab.key === "pending" ? undefined : tab.key, q: q || undefined }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">Chọn Ticket, kiểm tra nhân viên – món – số lượng, giao đồ rồi bấm Xác nhận đã giao hàng (lúc đó mới trừ điểm) hoặc Từ chối kèm lý do.</p>
      </div>
      <TicketWatcher tickets={items} mode="solace" />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <nav className="flex min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Danh sách đơn">
          {TABS.map((t) => {
            const on = t.key === tab.key
            return (
              <Link
                key={t.key}
                href={pageHref("/solace/tickets", { tab: t.key === "pending" ? undefined : t.key, q }, 1)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                {t.label}
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-primary-foreground/20" : "bg-muted")}>{counts[t.status]}</span>
              </Link>
            )
          })}
        </nav>
        <form action="/solace/tickets" className="flex min-w-0 gap-2 lg:w-80">
          {tab.key !== "pending" && <input type="hidden" name="tab" value={tab.key} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="Mã Ticket hoặc tên…" className="h-10 pl-9" aria-label="Tìm theo mã Ticket hoặc tên nhân viên" />
          </div>
          <Button type="submit" variant="outline" className="h-10">
            Tìm
          </Button>
        </form>
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed py-10 text-center text-muted-foreground">
          {q ? "Không có Ticket nào khớp." : tab.status === "PENDING" ? "Chưa có yêu cầu nào đang chờ." : "Chưa có Ticket nào."}
        </p>
      ) : (
        <TicketBoard tickets={items} />
      )}

      <Pagination
        page={page}
        pages={pageCount(total, size)}
        total={total}
        pageSize={size}
        href={(p) => pageHref("/solace/tickets", params, p)}
        label="Trang danh sách đơn"
        unit="Ticket"
        hideSingle
      />
    </div>
  )
}
