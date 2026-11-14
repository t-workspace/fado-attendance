import type { Metadata } from "next"
import Link from "next/link"
import { Inbox } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ReviewRequestActions } from "@/features/requests/components/request-actions"
import { RequestSummary } from "@/features/requests/components/request-item"
import { countPendingRequests, listPendingRequests, listReviewedRequests } from "@/features/requests/requests"
import { requireRole } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đơn chờ duyệt" }

const TABS = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "reviewed", label: "Đã xử lý" },
] as const

/** SCR-012 — HR: Đơn chờ duyệt (UC-010, UC-015, UC-016 · FR-026; BR-001, BR-027; WFH BR-033). */
export default async function HrRequestsPage({ searchParams }: PageProps<"/hr/requests">) {
  const me = await requireRole("HR")
  const sp = await searchParams
  const tab = sp.tab === "reviewed" ? "reviewed" : "pending"
  const [items, pendingCount] = await Promise.all([
    tab === "pending" ? listPendingRequests(db) : listReviewedRequests(db),
    countPendingRequests(db),
  ])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Đơn chờ duyệt</h1>
        <p className="text-muted-foreground">
          Nghỉ phép, làm việc tại nhà, công tác, bù công. Duyệt xong công và chuỗi 🔥 tính lại ngay; bù công thay giờ chấm của ngày đó. Buổi WFH đã
          duyệt, nhân viên chấm công được ngoài Wi-Fi văn phòng (vẫn xác thực vân tay / FaceID và selfie).
        </p>
      </div>

      <nav aria-label="Lọc" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/hr/requests?tab=${t.key}`}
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

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Inbox className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">{tab === "pending" ? "Không có đơn nào chờ duyệt." : "Chưa có đơn nào được xử lý."}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col divide-y">
            {items.map((r) => {
              const isMine = r.user.id === me.id
              return (
                <RequestSummary
                  key={`${r.kind}-${r.id}`}
                  r={r}
                  timeZone={env.APP_TIMEZONE}
                  showUser
                  actions={
                    r.status === "PENDING" ? (
                      <div className="flex flex-col items-start gap-1 md:items-end">
                        {isMine && <Badge variant="secondary">Của bạn — cần người khác duyệt</Badge>}
                        <ReviewRequestActions kind={r.kind} id={r.id} owner={r.user.fullName} isMine={isMine} />
                      </div>
                    ) : undefined
                  }
                />
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
