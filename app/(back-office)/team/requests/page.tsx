import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, Inbox } from "lucide-react"
import { ApprovalRulesSheet } from "@/features/requests/components/approval-rules-sheet"
import { formatYmd } from "@/features/attendance/engine/workday"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ReviewRequestActions } from "@/features/requests/components/request-actions"
import { RequestSummary } from "@/features/requests/components/request-item"
import { PeriodLockedBadge } from "@/features/requests/components/period-locked-badge"
import { isLocked, periodBounds, periodOf } from "@/features/attendance/engine/timesheet"
import { localDate } from "@/lib/time"
import { countPendingRequests, pagePendingRequests, pageReviewedRequests } from "@/features/requests/requests"
import { Pagination } from "@/components/pagination"
import { pageHref, pageParam } from "@/lib/pagination"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đơn chờ duyệt" }

const TABS = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "reviewed", label: "Đã xử lý" },
] as const

/**
 * SCR-012 — Quản lý trực tiếp: đơn chờ duyệt của nhân viên mình (UC-010, UC-015, UC-016, UC-023 · FR-026, FR-048;
 * BR-034, BR-001, BR-027; WFH BR-033). Chỉ thấy đơn của người nhận mình là quản lý (HR gán ở SCR-024).
 */
export default async function TeamRequestsPage({ searchParams }: PageProps<"/team/requests">) {
  const me = await requirePermission("request.review")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const sp = await searchParams
  const tab = sp.tab === "reviewed" ? "reviewed" : "pending"
  const page = pageParam(sp.page)
  const [list, pendingCount] = await Promise.all([
    tab === "pending" ? pagePendingRequests(db, me.id, page) : pageReviewedRequests(db, me.id, page),
    countPendingRequests(db, me.id),
  ])
  const items = list.items

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Đơn chờ duyệt</h1>
          <p className="text-sm text-muted-foreground">Đơn của nhân viên bạn quản lý.</p>
        </div>
        {/* Quy tắc chi tiết gom vào ngăn bên phải — trang chỉ giữ điều cần để hành động (hạn duyệt) */}
        <ApprovalRulesSheet />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Lọc" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/team/requests?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors",
              tab === t.key && "bg-background text-foreground shadow-sm",
            )}
          >
            {t.label}
            {t.key === "pending" && pendingCount > 0 && <Badge variant="warning">{pendingCount}</Badge>}
          </Link>
        ))}
        </nav>
        {/* BR-036 — hạn chốt công của kỳ đang mở */}
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarClock className="size-4" aria-hidden />
          Hạn duyệt: <b className="font-medium text-foreground">{formatYmd(periodBounds(periodOf(today))!.to, false)}</b>
        </span>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Inbox className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">{tab === "pending" ? "Không có đơn nào chờ bạn duyệt." : "Chưa có đơn nào được xử lý."}</p>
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
                showUser
                actions={
                  r.status !== "PENDING" ? undefined : isLocked(r.fromDate, today) ? (
                    <PeriodLockedBadge />
                  ) : (
                    <ReviewRequestActions kind={r.kind} id={r.id} owner={r.user.fullName} isMine={false} />
                  )
                }
              />
            ))}
            <Pagination
              className="mt-1"
              page={list.page}
              pages={list.pages}
              total={list.total}
              pageSize={list.pageSize}
              href={(p) => pageHref("/team/requests", { tab }, p)}
              label="Trang danh sách đơn"
              unit="đơn"
              hideSingle
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
