import type { Metadata } from "next"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { listCalendarDays } from "@/features/attendance/calendar"
import { CalendarDayForm, CalendarDayRowItem } from "@/features/attendance/components/calendar-days"
import { PolicyManager } from "@/features/policy/components/policy-manager"
import { policyAdminView } from "@/features/policy/policy"
import { GreetingsManager } from "@/features/rewards/components/greetings-manager"
import { listGreetings } from "@/features/rewards/greetings"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = findBackOfficeScreen("/hr/settings")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-031 — HR: lịch làm việc (FR-012, M3-01), nội quy (FR-024, M6-01), lời chúc (FR-013, M4-02). Tách khỏi SCR-019 của Admin
 * (PO 18/11/2026: Admin chỉ cấu hình Wi-Fi văn phòng, người dùng, vai trò) — PER `attendance_settings.manage`.
 */
export default async function HrSettingsPage({ searchParams }: PageProps<"/hr/settings">) {
  await requirePermission("attendance_settings.manage")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const thisYear = Number(today.slice(0, 4))
  const yearParam = Number((await searchParams).year)
  const year = Number.isInteger(yearParam) && Math.abs(yearParam - thisYear) <= 5 ? yearParam : thisYear
  const [days, greetings, policy] = await Promise.all([listCalendarDays(db, year), listGreetings(db), policyAdminView(db, today)])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">Thay đổi có hiệu lực ngay và được ghi vào nhật ký thao tác.</p>
      </div>

      <Card id="calendar">
        <CardHeader>
          <CardTitle>Lịch làm việc</CardTitle>
          <CardDescription>
            Ngày làm việc là Thứ 2 – Thứ 7 (từ 16/11/2026; trước đó Thứ 2 – Thứ 6), trừ ngày lễ và nghỉ bù; cộng ngày làm bù (Chủ nhật). Chấm
            công ngày không làm việc vẫn được ghi nhận nhưng không tính công. Sửa lịch thì công các ngày liên quan được tính lại ngay.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <nav aria-label="Chọn năm" className="flex flex-wrap gap-2">
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
              <Link
                key={y}
                href={`/hr/settings?year=${y}#calendar`}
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

      <Card id="policy">
        <CardHeader>
          <CardTitle>Nội quy & điều khoản dữ liệu</CardTitle>
          <CardDescription>
            Nhân viên phải đọc và đồng ý phiên bản đang hiệu lực trước khi chấm công, đăng ký thiết bị (FR-024). Dán nội dung vào đây rồi ban hành.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PolicyManager current={policy.current} upcoming={policy.upcoming} accepted={policy.accepted} staff={policy.staff} today={today} />
        </CardContent>
      </Card>

      <Card id="greetings">
        <CardHeader>
          <CardTitle>Lời chúc</CardTitle>
          <CardDescription>
            Mỗi lần chấm vào / ra hệ thống chọn xoay vòng một câu đang dùng. Biến: <code>{"{ten}"}</code> tên gọi, <code>{"{chuoi}"}</code> số ngày
            chuỗi (VD &quot;8 ngày&quot;), <code>{"{diem}"}</code> điểm vừa mở (VD &quot;+6 điểm&quot;), <code>{"{gio_lam}"}</code> giờ làm hôm nay. Câu không có
            biến chuỗi / điểm / giờ làm thì hệ thống tự thêm số liệu vào cuối.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GreetingsManager rows={greetings} />
        </CardContent>
      </Card>
    </div>
  )
}
