import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { listCalendarDays } from "@/features/attendance/calendar"
import { CalendarDayForm, CalendarDayRowItem } from "@/features/attendance/components/calendar-days"
import { OfficeNetworkForm, OfficeNetworkRowItem } from "@/features/attendance/components/office-networks"
import { listOfficeNetworks, matchNetwork } from "@/features/attendance/networks"
import { requireRole } from "@/lib/auth"
import { clientIpFrom } from "@/lib/client-ip"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"

export const metadata: Metadata = { title: "Cấu hình" }

const MATCH_LABEL = { ALLOW: "Đang ở mạng văn phòng", BLOCK: "Mạng bị chặn", NONE: "Ngoài mạng văn phòng" } as const

/**
 * SCR-019 — Admin cấu hình (UC-008). Mạng văn phòng (FR-010, M2-01), lịch làm việc (FR-012, M3-01). Lời chúc (M4-02),
 * quy tắc điểm (M4-01), nội quy (M6-01), ngân sách (M10-03) thêm vào trang này ở các task đó.
 */
export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  await requireRole("ADMIN")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const thisYear = Number(today.slice(0, 4))
  const yearParam = Number((await searchParams).year)
  const year = Number.isInteger(yearParam) && Math.abs(yearParam - thisYear) <= 5 ? yearParam : thisYear
  const ip = clientIpFrom((await headers()).get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS)
  const [networks, match, days] = await Promise.all([listOfficeNetworks(db), matchNetwork(db, ip), listCalendarDays(db, year)])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cấu hình</h1>
        <p className="text-muted-foreground">Thay đổi có hiệu lực ngay và được ghi vào nhật ký thao tác.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mạng văn phòng</CardTitle>
          <CardDescription>
            Chỉ nhận lần chấm từ IP thuộc dải &quot;Văn phòng&quot; và không thuộc dải &quot;Chặn&quot; (VD IP đi ra của VPN công ty). Hỗ trợ IPv4 và IPv6.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Máy bạn lúc này:</span>
            <span className="font-mono">{ip ?? "không xác định"}</span>
            <Badge variant={match === "ALLOW" ? "success" : match === "BLOCK" ? "destructive" : "secondary"}>{MATCH_LABEL[match]}</Badge>
          </div>
          <OfficeNetworkForm suggestIp={ip} />
          {networks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa có dải IP nào — chưa ai chấm công được. Thêm IP văn phòng (Q-17) trước khi cho dùng thử.
            </p>
          ) : (
            <div className="flex flex-col divide-y rounded-lg border p-3">
              {networks.map((n) => (
                <OfficeNetworkRowItem key={n.id} row={n} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card id="calendar">
        <CardHeader>
          <CardTitle>Lịch làm việc</CardTitle>
          <CardDescription>
            Ngày làm việc là Thứ 2 – Thứ 6, trừ ngày lễ và nghỉ bù; cộng ngày làm bù. Chấm công ngày không làm việc vẫn được ghi nhận nhưng
            không tính công. Sửa lịch thì công các ngày liên quan được tính lại ngay.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <nav aria-label="Chọn năm" className="flex flex-wrap gap-2">
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
              <Link
                key={y}
                href={`/admin/settings?year=${y}#calendar`}
                aria-current={y === year ? "page" : undefined}
                className={buttonVariants({ variant: y === year ? "default" : "outline", size: "sm" })}
              >
                {y}
              </Link>
            ))}
          </nav>
          <CalendarDayForm key={year} defaultDate={year === thisYear ? today : `${year}-01-01`} />
          {days.length === 0 ? (
            <p className="text-sm text-muted-foreground">Năm {year} chưa có ngày lễ nào — thêm ngày lễ theo thông báo của nhà nước.</p>
          ) : (
            <div className="flex flex-col divide-y rounded-lg border p-3">
              {days.map((d) => (
                <CalendarDayRowItem key={d.date} row={d} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
