import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, CalendarOff, ClockAlert, House, Inbox, Plane } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ApproverNote } from "@/features/requests/components/approver-note"
import { CancelRequestButton } from "@/features/requests/components/request-actions"
import { RequestSummary } from "@/features/requests/components/request-item"
import { PeriodLockedBadge } from "@/features/requests/components/period-locked-badge"
import { isLocked } from "@/features/attendance/engine/timesheet"
import { localDate } from "@/lib/time"
import { approverOf, pageMyRequests } from "@/features/requests/requests"
import { Pagination } from "@/components/pagination"
import { pageHref, pageParam } from "@/lib/pagination"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đơn của tôi" }

const NEW_BUTTONS = [
  { kind: "LEAVE", label: "Xin nghỉ phép", icon: CalendarOff },
  { kind: "WFH", label: "Làm tại nhà", icon: House },
  { kind: "TRIP", label: "Công tác", icon: Plane },
  { kind: "CORRECTION", label: "Bù công", icon: ClockAlert },
  { kind: "OFFDAY", label: "Làm Chủ nhật / lễ", icon: CalendarClock },
] as const

/** SCR-008 — Đơn của tôi (UC-010, UC-015, UC-016 · FR-025, FR-026, FR-033, FR-034; BR-033 WFH; người duyệt BR-034). */
export default async function MyRequestsPage({ searchParams }: PageProps<"/requests">) {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const page = pageParam((await searchParams).page)
  // 10 đơn / trang (quy ước lib/pagination.ts)
  const [list, approver] = await Promise.all([pageMyRequests(db, user.id, page), approverOf(db, user.id)])
  const items = list.items

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Đơn của tôi</h1>
        <p className="text-sm text-muted-foreground">
          Nghỉ phép, làm việc tại nhà, công tác, bù công khi quên chấm, làm Chủ nhật / ngày lễ. Quản lý trực tiếp duyệt trước khi tính công.
        </p>
      </div>

      <ApproverNote approver={approver} />

      <div className="grid grid-cols-2 gap-3">
        {NEW_BUTTONS.map((b) => (
          <Link key={b.kind} href={`/requests/new?kind=${b.kind}`} className={cn(buttonVariants({ variant: "outline" }), "h-12 gap-2")}>
            <b.icon aria-hidden /> {b.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Inbox className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">Bạn chưa có đơn nào.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col divide-y">
            {items.map((r) => (
              <RequestSummary
                key={`${r.kind}-${r.id}`}
                r={r}
                timeZone={env.APP_TIMEZONE}
                actions={r.status !== "PENDING" ? undefined : isLocked(r.fromDate, today) ? <PeriodLockedBadge /> : <CancelRequestButton kind={r.kind} id={r.id} />}
              />
            ))}
            <Pagination
              className="mt-1"
              page={list.page}
              pages={list.pages}
              total={list.total}
              pageSize={list.pageSize}
              href={(p) => pageHref("/requests", {}, p)}
              label="Trang đơn của tôi"
              unit="đơn"
              hideSingle
            />
          </CardContent>
        </Card>
      )}
    </>
  )
}
