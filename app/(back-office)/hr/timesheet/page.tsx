import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Download } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { daySymbol } from "@/features/attendance/engine/compute-day"
import { formatNumber, monthBounds, monthTitle, shiftMonth } from "@/features/attendance/engine/timesheet"
import { isoWeekday, isWeekend } from "@/features/attendance/engine/workday"
import { CELL_TONE, DAY_STATUS, SYMBOL_LEGEND } from "@/features/attendance/labels"
import { timesheet } from "@/features/attendance/timesheet"
import { requireRole } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"
import { cn } from "@/lib/utils"

const screen = findBackOfficeScreen("/hr/timesheet")
export const metadata: Metadata = { title: screen.title }

const WD = ["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"]

/**
 * SCR-015 — bảng công tháng (UC-017 · FR-036, FR-037; BR-008, BR-032; API-042, API-043). Hàng = nhân viên, cột = ngày,
 * ô = ký hiệu A.13; T7 / CN tô xám; cột tổng ở cuối; chạm ô → SCR-016 (STYLE_DESIGN §9.4). `?month=YYYY-MM&q=`
 */
export default async function TimesheetPage({ searchParams }: PageProps<"/hr/timesheet">) {
  await requireRole("HR") // BR-032 / AC-111: nhân viên mở đường dẫn → 403
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const sp = await searchParams
  const month = typeof sp.month === "string" && monthBounds(sp.month) ? sp.month : today.slice(0, 7)
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : ""
  const sheet = await timesheet(db, { month, q, today, timeZone: env.APP_TIMEZONE })
  const href = (m: string) => `/hr/timesheet?month=${m}${q ? `&q=${encodeURIComponent(q)}` : ""}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bảng công {monthTitle(month)}</h1>
          <p className="text-muted-foreground">Chạm vào một ô để xem chi tiết ngày, ảnh selfie và ví điểm của người đó.</p>
        </div>
        <a href={`/api/timesheet/export?month=${month}`} className={cn(buttonVariants(), "gap-2")}>
          <Download aria-hidden /> Xuất Excel
        </a>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1">
          <Link href={href(shiftMonth(month, -1))} aria-label="Tháng trước" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeft aria-hidden />
          </Link>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ts-month" className="sr-only">Tháng</Label>
            <Input id="ts-month" name="month" type="month" defaultValue={month} className="w-40" />
          </div>
          <Link href={href(shiftMonth(month, 1))} aria-label="Tháng sau" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRight aria-hidden />
          </Link>
        </div>
        <div className="flex min-w-48 flex-1 flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="ts-q" className="sr-only">Tìm người</Label>
          <Input id="ts-q" name="q" defaultValue={q} placeholder="Tìm theo tên, email, mã NV" />
        </div>
        <Button type="submit" variant="outline">Lọc</Button>
      </form>

      <Card className="py-0">
        <CardContent className="px-0">
          {sheet.rows.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{q ? `Không có ai khớp "${q}".` : "Chưa có nhân viên nào."}</p>
          ) : (
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-max border-separate border-spacing-0 text-sm">
                <thead className="sticky top-0 z-20 bg-card">
                  <tr>
                    <th scope="col" className="sticky left-0 z-30 min-w-40 border-b bg-card px-3 py-2 text-left font-medium">Nhân viên</th>
                    {sheet.dates.map((d) => (
                      <th key={d} scope="col" className={cn("w-11 border-b px-1 py-1 text-center text-xs font-medium", isWeekend(d) && "bg-muted text-muted-foreground")}>
                        <div className="tabular-nums">{Number(d.slice(8))}</div>
                        <div className="font-normal text-muted-foreground">{WD[isoWeekday(d)]}</div>
                      </th>
                    ))}
                    {["Tổng công", "Phép", "Muộn", "Phút thiếu", "Phút dư", "Bù công", "Chấm hộ"].map((h) => (
                      <th key={h} scope="col" className="border-b border-l px-2 py-2 text-right text-xs font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((r) => (
                    <tr key={r.user.id} className="group">
                      <th scope="row" className="sticky left-0 z-10 border-b bg-card px-3 py-1.5 text-left font-normal group-hover:bg-muted">
                        <div className="max-w-48 truncate font-medium">{r.user.fullName}</div>
                        <div className="max-w-48 truncate text-xs text-muted-foreground">{r.user.employeeCode ?? r.user.email}</div>
                      </th>
                      {r.days.map((d, i) => {
                        const date = sheet.dates[i]!
                        const sym = d ? daySymbol(d) : ""
                        return (
                          <td key={date} className={cn("border-b p-0.5 text-center", isWeekend(date) && "bg-muted/70")}>
                            <Link
                              href={`/hr/timesheet/${r.user.id}/${date}`}
                              title={d ? `${DAY_STATUS[d.status].label}${sym ? ` (${sym})` : ""}` : "Chưa dùng app"}
                              className={cn(
                                "flex h-9 items-center justify-center rounded text-xs font-semibold whitespace-nowrap hover:ring-2 hover:ring-ring/50",
                                d && sym ? CELL_TONE[DAY_STATUS[d.status].variant] : "text-muted-foreground",
                              )}
                            >
                              {sym || (d ? "" : "·")}
                            </Link>
                          </td>
                        )
                      })}
                      {[
                        formatNumber(r.summary.credit), formatNumber(r.summary.leaveDays), r.summary.lateCount, r.summary.missingMinutes,
                        r.summary.overtimeMinutes, r.summary.correctionCount, r.summary.proxyCount,
                      ].map((v, i) => (
                        <td key={i} className={cn("border-b border-l px-2 py-1.5 text-right tabular-nums", i === 0 && "font-semibold")}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        {SYMBOL_LEGEND.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="w-20 shrink-0 font-semibold text-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 font-semibold text-foreground">·</dt>
          <dd>Trước ngày bắt đầu dùng app</dd>
        </div>
      </dl>
    </div>
  )
}
