import type { Metadata } from "next"
import Link from "next/link"
import { CalendarOff, House, Inbox } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CancelRequestButton } from "@/features/requests/components/request-actions"
import { RequestSummary } from "@/features/requests/components/request-item"
import { listMyRequests } from "@/features/requests/requests"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đơn của tôi" }

/** SCR-008 — Đơn của tôi (UC-015 · FR-033, FR-026; BR-033 WFH). Đơn bù công (M7-01), công tác (M9-02) thêm sau. */
export default async function MyRequestsPage() {
  const user = await requireUser()
  const items = await listMyRequests(db, user.id)

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Đơn của tôi</h1>
        <p className="text-sm text-muted-foreground">Nghỉ phép, làm việc tại nhà — cả ngày hoặc theo buổi. HR duyệt trước khi tính công.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/requests/new?kind=LEAVE" className={cn(buttonVariants({ variant: "outline" }), "h-12 gap-2")}>
          <CalendarOff aria-hidden /> Xin nghỉ phép
        </Link>
        <Link href="/requests/new?kind=WFH" className={cn(buttonVariants(), "h-12 gap-2")}>
          <House aria-hidden /> Làm việc tại nhà
        </Link>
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
                actions={r.status === "PENDING" ? <CancelRequestButton kind={r.kind} id={r.id} /> : undefined}
              />
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}
