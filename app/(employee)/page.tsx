import Link from "next/link"
import { Flame, Wifi } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getTodayStatus } from "@/features/attendance/check"
import { CheckButton } from "@/features/attendance/components/check-button"
import { formatDuration } from "@/features/attendance/engine/work-minutes"
import { DAY_STATUS, MSG_NOT_WORKDAY } from "@/features/attendance/labels"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"

function greetingFor(hour: number) {
  if (hour < 11) return "Chào buổi sáng"
  if (hour < 14) return "Chào buổi trưa"
  if (hour < 18) return "Chiều vui vẻ"
  return "Chào buổi tối"
}

/**
 * SCR-002 — Chấm công (trang chủ). Nút Chấm vào/ra (FR-008, FR-009, M2-02/03); trạng thái ngày (FR-011, M3-02) và
 * ngày không làm việc (FR-012, BR-009); chuỗi 🔥 nối dữ liệu thật ở M4-05 (FR-016).
 */
export default async function HomePage() {
  const user = await requireUser()
  const today = await getTodayStatus(db, user.id, env.APP_TIMEZONE)
  const now = new Date()
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: env.APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  const hour = Number(get("hour"))
  const firstName = user.fullName.split(" ").at(-1)
  const status = DAY_STATUS[today.day.status]

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-lg font-bold tracking-tight">
            {greetingFor(hour)}, {firstName}
          </p>
          <p className="text-sm text-muted-foreground first-letter:uppercase">
            {get("weekday")}, {get("day")}/{get("month")}/{get("year")}
          </p>
        </div>
        <Avatar className="size-10">
          <AvatarFallback className="bg-primary/15 font-bold text-primary">{firstName?.[0] ?? "?"}</AvatarFallback>
        </Avatar>
      </header>

      <div className="flex items-end justify-between gap-3">
        <span className="text-[56px] leading-none font-extrabold tracking-tighter tabular-nums">
          {get("hour")}:{get("minute")}
        </span>
        <Badge variant="outline" className="gap-1.5">
          <Wifi aria-hidden /> Kiểm tra Wi-Fi khi chấm
        </Badge>
      </div>

      <Card>
        <CardContent className="grid grid-cols-[1fr_1fr_auto] items-center gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Giờ vào</p>
            <p className="text-xl font-bold tabular-nums">{today.inTime ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Giờ ra</p>
            <p className="text-xl font-bold tabular-nums">{today.outTime ?? "—"}</p>
          </div>
          {/* FR-011 — trạng thái ngày (BR-008), badge có chữ (STYLE_DESIGN §3.1) */}
          <div className="flex flex-col items-end gap-1">
            <Badge variant={status.variant}>{status.label}</Badge>
            {today.workMinutes !== null && <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(today.workMinutes)}</span>}
          </div>
          {!today.day.workday && (
            <p className="col-span-3 text-sm text-muted-foreground">
              {MSG_NOT_WORKDAY}
              {today.day.calendarName ? ` (${today.day.calendarName})` : ""} — chấm công vẫn được ghi nhận nhưng không tính công.
            </p>
          )}
          {today.day.workday && today.day.calendarName && (
            <p className="col-span-3 text-sm text-muted-foreground">Hôm nay là ngày làm bù ({today.day.calendarName}).</p>
          )}
          {today.after20h && <p className="col-span-3 text-sm text-muted-foreground">Ra sau 20:00 — công chỉ tính đến 20:00.</p>}
        </CardContent>
      </Card>

      {today.attendanceExempt ? (
        <p className="text-center text-sm text-muted-foreground">Tài khoản của bạn không cần chấm công.</p>
      ) : (
        <>
          <CheckButton kind={today.inTime ? "OUT" : "IN"} firstName={firstName ?? ""} />
          {today.device === "NONE" && (
            <p className="-mt-2 text-center text-sm text-muted-foreground">
              Bạn chưa có thiết bị chấm công.{" "}
              <Link href="/me/device" className={buttonVariants({ variant: "link", className: "h-auto p-0" })}>
                Đăng ký thiết bị
              </Link>
            </p>
          )}
          {today.device === "PENDING" && <p className="-mt-2 text-center text-sm text-muted-foreground">Thiết bị của bạn đang chờ HR duyệt.</p>}
          {today.device === "EXCEPTION" && today.exceptionValidTo && (
            <p className="-mt-2 text-center text-sm text-muted-foreground">
              Bạn đang chấm bằng ngoại lệ thiết bị đến {formatDateTime(today.exceptionValidTo, env.APP_TIMEZONE)}.
            </p>
          )}
        </>
      )}

      <Card>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="flex items-baseline gap-2 text-reward">
              <Flame className="size-6 self-center" aria-hidden />
              <span className="text-3xl font-extrabold tabular-nums">0</span>
              <span className="font-semibold">ngày đúng giờ</span>
            </span>
            <Badge className="bg-reward/15 text-reward">Chuỗi đúng giờ</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Đến đúng giờ 5 ngày liên tiếp để nhận <b className="text-foreground">+50 điểm</b>. Sắp có ở M4-05.
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full w-0 rounded-full bg-reward" />
          </div>
        </CardContent>
      </Card>
    </>
  )
}
