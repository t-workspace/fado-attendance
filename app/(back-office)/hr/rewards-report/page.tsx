import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { monthBounds, monthTitle, shiftMonth } from "@/features/attendance/engine/timesheet"
import { POINT_SOURCE, type PointSourceValue } from "@/features/rewards/labels"
import { costReport } from "@/features/solace/budget"
import { BudgetForm } from "@/features/solace/components/budget-form"
import { formatVnd } from "@/features/solace/engine"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { can } from "@/lib/permissions"
import { localDate } from "@/lib/time"
import { cn } from "@/lib/utils"

const screen = findBackOfficeScreen("/hr/rewards-report")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-017 — Báo cáo chi phí quà (UC-018 · FR-041; BR-030; API-052 — HR, Admin). Admin đặt ngân sách tháng ngay tại đây
 * (API-053, PER-015) [thiết kế ghi SCR-019 — đặt cạnh báo cáo cho dễ so].
 */
export default async function RewardsReportPage({ searchParams }: PageProps<"/hr/rewards-report">) {
  const user = await requirePermission("rewards_report.view")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const sp = await searchParams
  const asked = typeof sp.month === "string" ? sp.month : ""
  const month = monthBounds(asked) ? asked : today.slice(0, 7)
  const r = await costReport(db, `${month}-01`, today)
  const isAdmin = can(user, "reward_rules.manage")
  const href = (m: string) => `/hr/rewards-report?month=${m}`
  const fmt = (n: number) => new Intl.NumberFormat("vi-VN").format(n)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Chi phí quà {monthTitle(month)}</h1>
          <p className="text-muted-foreground">Chi phí = điểm đã đổi tại quầy × {fmt(r.vndPerPoint)} đ. Điểm phát ra chỉ là điểm trong ví, chưa thành chi phí.</p>
        </div>
        <div className="flex items-center gap-1">
          <Link href={href(shiftMonth(month, -1))} aria-label="Tháng trước" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeft aria-hidden />
          </Link>
          <Link href={href(shiftMonth(month, 1))} aria-label="Tháng sau" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRight aria-hidden />
          </Link>
        </div>
      </div>

      {(r.level === "WARN" || r.level === "EXCEEDED") && (
        <div role="alert" className={cn("flex items-start gap-3 rounded-xl border p-4", r.level === "EXCEEDED" ? "border-destructive/40 bg-destructive/10" : "border-warning/40 bg-warning/10")}>
          <TriangleAlert className={cn("mt-0.5 size-5 shrink-0", r.level === "EXCEEDED" ? "text-destructive" : "text-warning")} aria-hidden />
          <div>
            <p className="font-semibold">{r.level === "EXCEEDED" ? "Đã dùng hết ngân sách tháng" : "Đã dùng 80% ngân sách"} ({String(r.pct).replace(".", ",")}%)</p>
            <p className="text-sm text-muted-foreground">
              {r.level === "EXCEEDED"
                ? r.budget?.onExceed === "PAUSE_BOX"
                  ? "Hộp điểm đang tạm dừng tới tháng sau. Chấm công vẫn bình thường."
                  : "Theo lựa chọn hiện tại: chỉ cảnh báo, hộp điểm vẫn mở."
                : "Khi tới 100%, hệ thống làm theo lựa chọn của Admin."}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Chi phí đã đổi</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatVnd(r.costVnd)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Ngân sách</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{r.budget ? formatVnd(r.budget.budgetVnd) : "Chưa đặt"}</CardTitle>
          </CardHeader>
          {r.pct !== null && (
            <CardContent>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.min(100, r.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Đã dùng ngân sách">
                <div className={cn("h-full", r.level === "EXCEEDED" ? "bg-destructive" : r.level === "WARN" ? "bg-warning" : "bg-success")} style={{ width: `${Math.min(100, r.pct)}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Đã dùng {String(r.pct).replace(".", ",")}%</p>
            </CardContent>
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Điểm đã đổi</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{fmt(r.redeemedPoints)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{r.redemptions} phiếu đã giao</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Điểm phát ra</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{fmt(r.issuedTotal)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Quy đổi tối đa {formatVnd(r.issuedTotal * r.vndPerPoint)}</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Điểm phát theo nguồn</CardTitle>
          </CardHeader>
          <CardContent>
            {r.issued.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có điểm nào trong tháng.</p>
            ) : (
              <ul className="flex flex-col divide-y text-sm">
                {r.issued.map((s) => (
                  <li key={s.source} className="flex items-center justify-between py-2">
                    <span>{POINT_SOURCE[s.source as PointSourceValue] ?? s.source}</span>
                    <span className="font-semibold tabular-nums">{fmt(s.points)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Món đổi nhiều</CardTitle>
          </CardHeader>
          <CardContent>
            {r.topItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có phiếu nào được giao.</p>
            ) : (
              <ol className="flex flex-col divide-y text-sm">
                {r.topItems.map((t, i) => (
                  <li key={t.itemName} className="flex items-center gap-3 py-2">
                    <span className="w-5 text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{t.itemName}</span>
                    <Badge variant="secondary">{t.count} phiếu</Badge>
                    <span className="w-16 text-right tabular-nums">{fmt(t.points)}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {isAdmin && (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Ngân sách tháng</CardTitle>
            <CardDescription>Cảnh báo khi đã đổi 80%; tới 100% làm theo lựa chọn bên dưới.</CardDescription>
          </CardHeader>
          <CardContent>
            <BudgetForm month={month} budgetVnd={r.budget?.budgetVnd ?? null} onExceed={r.budget?.onExceed ?? "WARN"} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
