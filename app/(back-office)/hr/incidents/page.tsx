import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { HandleReportButton, IncidentForm } from "@/features/attendance/components/incident-form"
import { formatYmd } from "@/features/attendance/engine/workday"
import { countErrorReports, countOpenErrorReports, listErrorReports } from "@/features/attendance/error-reports"
import { countIncidents, listIncidents } from "@/features/attendance/incidents"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { Pagination } from "@/components/pagination"
import { clampPage, PAGE_SIZE, pageCount, pageHref, pageParam } from "@/lib/pagination"

const screen = findBackOfficeScreen("/hr/incidents")
export const metadata: Metadata = { title: screen.title }

const TABS = [
  { key: "incidents", label: "Sự cố" },
  { key: "reports", label: "Báo lỗi" },
  { key: "handled", label: "Báo lỗi đã xử lý" },
] as const

/** Thông tin thiết bị gửi kèm báo lỗi → một dòng dễ đọc. */
function clientSummary(info: unknown) {
  if (!info || typeof info !== "object") return ""
  const i = info as Record<string, unknown>
  return [i.platform, i.browser, i.screen, i.online === false ? "mất mạng" : null, i.page].filter(Boolean).join(" · ")
}

/** SCR-014 — HR: sự cố & báo lỗi (UC-012 · FR-028, FR-029; BR-024; API-026 → API-028). `?tab=` */
export default async function IncidentsPage({ searchParams }: PageProps<"/hr/incidents">) {
  await requirePermission("incident.manage")
  const sp = await searchParams
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "incidents"
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const tz = env.APP_TIMEZONE
  // 20 dòng / trang (lib/pagination.ts): đếm trước để kẹp trang, rồi lấy đúng trang
  const total = tab === "incidents" ? await countIncidents(db) : await countErrorReports(db, tab === "handled")
  const page = clampPage(pageParam(sp.page), total, PAGE_SIZE.table)
  const pager = (
    <Pagination
      className="mt-3"
      page={page}
      pages={pageCount(total, PAGE_SIZE.table)}
      total={total}
      pageSize={PAGE_SIZE.table}
      href={(p) => pageHref("/hr/incidents", { tab }, p)}
      label={tab === "incidents" ? "Trang sự cố" : "Trang báo lỗi"}
      unit={tab === "incidents" ? "sự cố" : "báo lỗi"}
      hideSingle
    />
  )
  const [openCount, incidents, reports, people] = await Promise.all([
    countOpenErrorReports(db),
    tab === "incidents" ? listIncidents(db, tz, page) : [],
    tab === "incidents" ? [] : listErrorReports(db, tab === "handled", page),
    tab === "incidents" ? db.user.findMany({ where: { attendanceExempt: false }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }) : [],
  ])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sự cố & báo lỗi</h1>
        <p className="text-muted-foreground">Khi server, mạng hoặc Wi-Fi lỗi làm nhiều người không chấm được: khai báo sự cố để bù công hàng loạt.</p>
      </div>

      <nav aria-label="Mục" className="flex w-fit flex-wrap gap-1 rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.key} href={`/hr/incidents?tab=${t.key}`} aria-current={tab === t.key ? "page" : undefined}
            className={cn("flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground", tab === t.key && "bg-background text-foreground shadow-sm")}
          >
            {t.label}
            {t.key === "reports" && openCount > 0 && <Badge variant="warning">{openCount}</Badge>}
          </Link>
        ))}
      </nav>

      {tab === "incidents" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Khai báo sự cố</CardTitle>
              <CardDescription>Người đã chấm đúng không bị ảnh hưởng; chỉ bù cho người thiếu giờ vào / ra.</CardDescription>
            </CardHeader>
            <CardContent>
              <IncidentForm today={today} people={people} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Sự cố gần đây</CardTitle>
            </CardHeader>
            <CardContent>
              {incidents.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có sự cố nào.</p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {incidents.map((i) => (
                    <li key={i.id} className="flex flex-col gap-0.5 py-2.5 text-sm first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{formatYmd(localDate(i.startsAt, tz))}</span>
                        <span className="tabular-nums">{i.window}</span>
                        <Badge variant="outline">{i.scope === "ALL" ? "Toàn công ty" : `${i.listed} người`}</Badge>
                        <Badge variant="info">Bù {i.affected} người</Badge>
                      </div>
                      <p className="break-words text-muted-foreground">{i.description}</p>
                      <p className="text-xs text-muted-foreground">Khai báo {formatDateTime(i.createdAt, tz)} bởi {i.createdBy}</p>
                    </li>
                  ))}
                </ul>
              )}
              {pager}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent>
            {reports.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tab === "handled" ? "Chưa có báo lỗi nào được xử lý." : "Không có báo lỗi nào cần xử lý."}</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {reports.map((r) => (
                  <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-start md:justify-between">
                    <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/hr/timesheet/${r.user.id}/${localDate(r.createdAt, tz)}`} className="font-medium hover:underline">{r.user.fullName}</Link>
                        <span className="text-muted-foreground tabular-nums">{formatDateTime(r.createdAt, tz)}</span>
                        {r.lastErrorCode && <Badge variant="warning">{r.lastErrorCode}</Badge>}
                      </div>
                      <p className="break-words whitespace-pre-line">{r.message}</p>
                      <p className="text-xs break-words text-muted-foreground">{clientSummary(r.clientInfo) || "Không có thông tin thiết bị"}</p>
                      {r.handledAt && (
                        <p className="text-xs text-muted-foreground">Xử lý {formatDateTime(r.handledAt, tz)}{r.handledBy ? ` bởi ${r.handledBy.fullName}` : ""}</p>
                      )}
                    </div>
                    {!r.handledAt && <HandleReportButton id={r.id} />}
                  </li>
                ))}
              </ul>
            )}
            {pager}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
