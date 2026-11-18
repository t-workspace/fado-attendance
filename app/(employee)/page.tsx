import { headers } from "next/headers"
import Link from "next/link"
import { CalendarCheck, ChevronRight, Clock, House, Wifi, WifiOff } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { getTodayStatus } from "@/features/attendance/check"
import { CheckButton } from "@/features/attendance/components/check-button"
import { DeviceSetupCard } from "@/features/attendance/components/device-setup-card"
import { formatDuration } from "@/features/attendance/engine/work-minutes"
import { DAY_STATUS, MSG_NOT_WORKDAY } from "@/features/attendance/labels"
import { matchNetwork } from "@/features/attendance/networks"
import { PolicyRequiredCard } from "@/features/policy/components/policy-required-card"
import { WFH_PART_LABEL } from "@/features/requests/labels"
import { policyStatus } from "@/features/policy/policy"
import { HonorAvatar } from "@/features/rewards/components/honor-avatar"
import { StreakCard } from "@/features/rewards/components/streak-card"
import { initialsOf } from "@/features/rewards/engine/honors"
import { isHonored } from "@/features/rewards/honors"
import { PeriodStatsCard } from "@/features/attendance/components/period-stats-card"
import { myPeriodStats } from "@/features/attendance/period-stats"
import { TodayBox } from "@/features/rewards/components/today-box"
import { requireUser } from "@/lib/auth"
import { BACK_OFFICE_GROUPS } from "@/lib/navigation"
import { can } from "@/lib/permissions"
import { clientIpFrom } from "@/lib/client-ip"
import { db } from "@/lib/db"
import { env, selfieEnabled } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { localDate } from "@/lib/time"

const devicePart = (d: { label: string; registeredAt: Date }) => ({
  label: d.label,
  registeredAt: formatDateTime(d.registeredAt, env.APP_TIMEZONE),
})

function greetingFor(hour: number) {
  if (hour < 11) return "Chào buổi sáng"
  if (hour < 14) return "Chào buổi trưa"
  if (hour < 18) return "Chiều vui vẻ"
  return "Chào buổi tối"
}

/**
 * SCR-002 — Chấm công (trang chủ). Nút Chấm vào/ra (FR-008, FR-009, M2-02/03); trạng thái ngày (FR-011, M3-02) và
 * ngày không làm việc (FR-012, BR-009); hộp điểm hôm nay (FR-014) và chuỗi 🔥 + dải T2–T7 (FR-016, M4); WFH (BR-033).
 */
export default async function HomePage() {
  const user = await requireUser()
  const h = await headers()
  const now = new Date()
  const [today, network, policy, stats, honored] = await Promise.all([
    getTodayStatus(db, user.id, env.APP_TIMEZONE),
    matchNetwork(db, clientIpFrom(h.get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS)),
    policyStatus(db, user.id, localDate(now, env.APP_TIMEZONE)),
    // PO 17/11 — thống kê gọn kỳ công; lỗi không chặn trang Chấm công
    myPeriodStats(db, { userId: user.id, today: localDate(now, env.APP_TIMEZONE), timeZone: env.APP_TIMEZONE }).catch(() => null),
    // FR-051 — khung vinh danh trên avatar, đồng bộ với trang Tôi (SCR-009); lỗi không chặn trang Chấm công
    isHonored(db, { userId: user.id, today: localDate(now, env.APP_TIMEZONE), timeZone: env.APP_TIMEZONE }).catch(() => false),
  ])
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
  const box = today.rewards.box
  const boxKey = `${user.id}:${localDate(now, env.APP_TIMEZONE)}`
  /** Màn hình đầu tiên của khu quản lý người này được vào (người miễn chấm công) */
  const backOffice = BACK_OFFICE_GROUPS.flatMap((g) => g.items).find((s) => can(user, s.permission))?.href ?? null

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
        <Link
          href="/me"
          aria-label="Mở trang Tôi"
          className="flex size-11 items-center justify-center rounded-full outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <HonorAvatar initials={initialsOf(user.fullName)} honored={honored} size="md" />
        </Link>
      </header>

      <div className="flex items-end justify-between gap-3">
        <span className="text-[56px] leading-none font-extrabold tracking-tighter tabular-nums">
          {get("hour")}:{get("minute")}
        </span>
        {/* FR-010 — mạng đang dùng so với danh sách IP văn phòng lúc mở trang (BR-005); lúc bấm Chấm server kiểm lại */}
        {network === "ALLOW" ? (
          <Badge variant="success" className="gap-1.5">
            <Wifi aria-hidden /> Đang ở Wi-Fi văn phòng
          </Badge>
        ) : today.wfh ? (
          // BR-033 — có đơn WFH đã duyệt hôm nay (buổi WFH không chấm)
          <Badge variant="info" className="gap-1.5">
            <House aria-hidden /> WFH {WFH_PART_LABEL[today.wfh]}
          </Badge>
        ) : (
          <Badge variant="warning" className="gap-1.5" title="Chấm công chỉ được khi dùng Wi-Fi Fado (tắt 4G, VPN)">
            <WifiOff aria-hidden /> Chưa ở Wi-Fi Fado
          </Badge>
        )}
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
              {today.day.calendarName ? ` (${today.day.calendarName})` : ""}
              {today.offday === "OVERTIME"
                ? " — bạn có đơn tăng ca đã duyệt, chấm vào / ra để ghi giờ tăng ca."
                : today.offday === "SHIFT"
                  ? " — bạn có đơn làm ngày nghỉ đã duyệt, công tính theo buổi như ngày thường."
                  : " — có chấm cũng không tính công, trừ khi có đơn Làm ngày nghỉ được duyệt."}
            </p>
          )}
          {today.day.workday && today.day.calendarName && (
            <p className="col-span-3 text-sm text-muted-foreground">Hôm nay là ngày làm bù ({today.day.calendarName}).</p>
          )}
          {today.day.workday && today.wfh && today.wfh !== "FULL" && (
            <p className="col-span-3 text-sm text-muted-foreground">
              WFH {WFH_PART_LABEL[today.wfh]} — buổi đó không cần chấm; buổi còn lại chấm ở văn phòng như thường.
            </p>
          )}
          {/* Quy tắc v3: đi muộn / về sớm chỉ ghi nhận (ngày trước 19/11 còn hạn vào muộn — tooLate — thì không hiện câu này) */}
          {today.day.workday && !today.day.tooLate && (today.day.late || today.day.early) && (
            <p className="col-span-3 text-sm text-warning">
              {[
                today.day.late ? `Đi muộn ${formatDuration(today.day.lateMinutes)}` : null,
                today.day.early ? `về sớm ${formatDuration(today.day.earlyMinutes)}` : null,
              ]
                .filter(Boolean)
                .join(", ")
                .replace(/^./, (c) => c.toUpperCase())}{" "}
              — chỉ ghi nhận, không trừ công.
            </p>
          )}
          {/* M12 — giờ làm theo quy định + khung chấm hôm nay (HR cấu hình ở SCR-023) */}
          {today.day.workday && (
            <Link
              href="/policy"
              className="col-span-3 -mb-1 flex items-center gap-1.5 border-t pt-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <Clock className="size-3.5" aria-hidden />
              <span className="flex-1 tabular-nums">
                Giờ làm {today.rules.workStart}–{today.rules.workEnd}
              </span>
              <span className="font-medium text-primary">Quy tắc</span>
              <ChevronRight className="size-3.5 text-primary" aria-hidden />
            </Link>
          )}
          {box && (
            <div className="col-span-3 empty:hidden">
              <TodayBox box={box} boxKey={boxKey} />
            </div>
          )}        </CardContent>
      </Card>

      {today.attendanceExempt ? (
        // ADR-016 sửa 18/11/2026 — HR đánh dấu miễn chấm công: không nút chấm, không điểm; dùng các chức năng theo vai trò
        <Card>
          <CardContent className="flex flex-col gap-2 text-sm">
            <p className="font-medium">Bạn được miễn chấm công</p>
            <p className="text-muted-foreground">
              Không cần chấm vào / ra, không tính điểm. Các việc của bạn (xem nhân viên, duyệt đơn, báo cáo…) nằm ở khu quản lý.
            </p>
            {backOffice && (
              <Link href={backOffice} className="mt-1 inline-flex items-center gap-1 font-medium text-primary">
                Mở khu quản lý <ChevronRight className="size-4" aria-hidden />
              </Link>
            )}
          </CardContent>
        </Card>
      ) : today.requestDay && today.day.workday ? (
        // BR-026, BR-033 (16/11/2026) — đơn cả ngày đã duyệt: không chấm, ghi đủ giờ làm, chuỗi 🔥 giữ
        <Card className="border-info/40 bg-info/10">
          <CardContent className="flex items-start gap-3">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-info" aria-hidden />
            <div className="text-sm">
              <p className="font-medium">Hôm nay bạn {today.requestDay} — không cần chấm công</p>
              <p className="text-muted-foreground">
                {today.requestDay === "nghỉ phép"
                  ? "Đơn nghỉ phép đã được duyệt. Chuỗi 🔥 được giữ."
                  : `Đơn đã được duyệt: ngày công ghi ${today.rules.workStart}–${today.rules.workEnd}, chuỗi 🔥 được giữ.`}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : policy.required ? (
        // BR-021 — chưa đồng ý nội quy đang hiệu lực: không có nút Chấm (AC-082)
        <PolicyRequiredCard />
      ) : (
        <>
          {today.device === "ACTIVE" || today.device === "EXCEPTION" ? (
            <CheckButton
              kind={today.inTime ? "OUT" : "IN"}
              boxKey={boxKey}
              selfie={selfieEnabled()}
              checkedOut={today.checkedOut}
              outTime={today.outTime}
              times={today.rules}
              workday={today.day.workday}
              timeZone={env.APP_TIMEZONE}
              activeDevice={today.activeDevice && devicePart(today.activeDevice)}
              pendingDevice={today.pendingDevice && devicePart(today.pendingDevice)}
            />
          ) : (
            <DeviceSetupCard state={today.device} />
          )}
          {today.device === "EXCEPTION" && today.exceptionValidTo && (
            <p className="-mt-2 text-center text-sm text-muted-foreground">
              Bạn đang chấm bằng ngoại lệ thiết bị đến {formatDateTime(today.exceptionValidTo, env.APP_TIMEZONE)}.
            </p>
          )}
        </>
      )}

      {/* FR-016 — chuỗi đúng giờ, tính khi đọc từ ngày công (người miễn chấm công không có) */}
      {!today.attendanceExempt && <StreakCard streak={today.streak} today={localDate(now, env.APP_TIMEZONE)} />}
      {stats && !today.attendanceExempt && <PeriodStatsCard stats={stats} />}
    </>
  )
}
