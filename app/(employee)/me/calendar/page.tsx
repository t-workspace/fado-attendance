import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Pagination } from "@/components/pagination"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { daySymbol } from "@/features/attendance/engine/compute-day"
import { formatNumber, periodBounds, periodOf, periodTitle, shiftMonth } from "@/features/attendance/engine/timesheet"
import { formatDuration } from "@/features/attendance/engine/work-minutes"
import { formatYmd, isoWeekday } from "@/features/attendance/engine/workday"
import { CELL_TONE, DAY_STATUS, SYMBOL_LEGEND } from "@/features/attendance/labels"
import { myCalendar } from "@/features/attendance/timesheet"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { PAGE_SIZE, pageHref, pageParam, paginate } from "@/lib/pagination"
import { localDate, localTime } from "@/lib/time"
import { cn } from "@/lib/utils"

const screen = EMPLOYEE_SCREENS.calendar!
export const metadata: Metadata = { title: screen.title }

const WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

/**
 * SCR-007 — Lịch công của tôi (UC-017 · FR-035; BR-008, BR-032, BR-036): lịch theo kỳ công 28 → 27, ký hiệu A.13, giờ vào/ra từng ngày.
 * `?month=YYYY-MM&page=N` — "Chi tiết từng ngày" phân trang 10 ngày (PO 17/11, quy ước `lib/pagination.ts`).
 */
export default async function MyCalendarPage({ searchParams }: PageProps<"/me/calendar">) {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const sp = await searchParams
  const month = typeof sp.month === "string" && periodBounds(sp.month) ? sp.month : periodOf(today)
  const cal = await myCalendar(db, { userId: user.id, month, today, timeZone: env.APP_TIMEZONE })
  const lead = isoWeekday(cal.dates[0]!) - 1
  const s = cal.summary
  const recorded = cal.days.map((d, i) => ({ d, date: cal.dates[i]! })).filter((x) => x.d && (x.d.symbol || x.d.inAt)).reverse()
  const detail = paginate(recorded, pageParam(sp.page), PAGE_SIZE.mobile)
  const nav = (m: string) => `/me/calendar?month=${m}`

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Lịch công</h1>
        <nav aria-label="Đổi kỳ công" className="flex items-center gap-1">
          <Link href={nav(shiftMonth(month, -1))} aria-label="Kỳ trước" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronLeft aria-hidden />
          </Link>
          <span className="min-w-28 text-center text-sm font-medium capitalize">Kỳ {month.slice(5, 7)}/{month.slice(0, 4)}</span>
          <Link href={nav(shiftMonth(month, 1))} aria-label="Kỳ sau" className={buttonVariants({ variant: "outline", size: "icon" })}>
            <ChevronRight aria-hidden />
          </Link>
        </nav>
      </div>

      <p className="-mt-2 text-sm text-muted-foreground first-letter:uppercase">{periodTitle(month)} — chốt công ngày 27, từ 28 là kỳ mới.</p>

      <Card>
        <CardContent className="grid grid-cols-4 gap-3 text-center">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{formatNumber(s.credit)}</p>
            <p className="text-xs text-muted-foreground">Tổng công</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums">{formatNumber(s.leaveDays)}</p>
            <p className="text-xs text-muted-foreground">Ngày phép</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums">{s.lateCount}</p>
            <p className="text-xs text-muted-foreground">Lần đi muộn</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums">{s.earlyCount}</p>
            <p className="text-xs text-muted-foreground">Lần về sớm</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`Lịch ${periodTitle(month)}`}>
            {WEEK.map((w) => (
              <div key={w} role="columnheader" className="pb-1 text-xs font-medium text-muted-foreground">{w}</div>
            ))}
            {Array.from({ length: lead }, (_, i) => <div key={`lead-${i}`} />)}
            {cal.dates.map((date, i) => {
              const d = cal.days[i]
              const sym = d ? daySymbol(d) : ""
              const tone = d && sym ? CELL_TONE[DAY_STATUS[d.status].variant] : ""
              return (
                <div
                  key={date}
                  role="gridcell"
                  aria-label={`${formatYmd(date)}: ${d ? DAY_STATUS[d.status].label : "Chưa dùng app"}`}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-start gap-0.5 rounded-md border p-1",
                    date === today && "border-primary ring-1 ring-primary",
                    d && !d.workday && !sym && "bg-muted/60",
                    tone,
                  )}
                >
                  <span className="text-[11px] leading-none text-muted-foreground tabular-nums">
                    {Number(date.slice(8))}
                    {Number(date.slice(8)) > 27 || Number(date.slice(8)) === 1 ? `/${Number(date.slice(5, 7))}` : ""}
                  </span>
                  <span className="text-[13px] leading-tight font-semibold break-all">{sym}</span>
                  {d?.inAt && <span className="text-[10px] leading-none text-muted-foreground tabular-nums">{localTime(d.inAt, env.APP_TIMEZONE)}</span>}
                </div>
              )
            })}
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
            {SYMBOL_LEGEND.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-20 shrink-0 font-semibold text-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card id="chi-tiet" className="scroll-mt-4">
        <CardHeader>
          <CardTitle>Chi tiết từng ngày</CardTitle>
        </CardHeader>
        <CardContent>
          {recorded.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {cal.startedOn ? "Kỳ này chưa có ngày công nào." : "Bạn chưa chấm công lần nào — lịch công bắt đầu từ lần chấm đầu tiên."}
            </p>
          ) : (
            <>
            <ul className="flex flex-col divide-y">
              {detail.items.map(({ d, date }) => {
                const st = DAY_STATUS[d!.status]
                return (
                  <li key={date} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{formatYmd(date)}</span>
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {daySymbol(d!) && <span className="font-mono text-sm">{daySymbol(d!)}</span>}
                      {d!.wfh && <Badge variant="info">WFH</Badge>}
                    </div>
                    <p className="text-[13px] text-muted-foreground tabular-nums">
                      {d!.inAt ? `Vào ${localTime(d!.inAt, env.APP_TIMEZONE)}` : "Không có giờ vào"}
                      {d!.outAt ? ` · Ra ${localTime(d!.outAt, env.APP_TIMEZONE)}` : d!.inAt ? " · Chưa có giờ ra" : ""}
                      {d!.workMinutes !== null ? ` · ${formatDuration(d!.workMinutes)}` : ""}
                      {d!.calendarName ? ` · ${d!.calendarName}` : ""}
                    </p>
                    {["MISSING_OUT", "ABSENT", "NEEDS_REVIEW", "SHORT"].includes(d!.status) && d!.workday && (
                      <Link href={`/requests/new?kind=CORRECTION&date=${date}`} className="text-[13px] font-medium text-primary underline-offset-4 hover:underline">
                        Quên chấm? Tạo đơn bù công
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
            <Pagination
              className="mt-3"
              page={detail.page}
              pages={detail.pages}
              total={detail.total}
              pageSize={detail.pageSize}
              href={(p) => pageHref("/me/calendar", { month }, p, "#chi-tiet")}
              label="Trang chi tiết từng ngày"
              unit="ngày"
            />
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
