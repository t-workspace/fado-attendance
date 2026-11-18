import type { Metadata } from "next"
import Link from "next/link"
import { BriefcaseBusiness, CalendarDays, ChevronRight, FileCheck, Flame, LayoutDashboard, LogOut, MessageCircle, Smartphone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ThemeSwitch } from "@/components/theme-switch"
import { ErrorReportDialog } from "@/features/attendance/components/error-report-dialog"
import { HonorAvatar } from "@/features/rewards/components/honor-avatar"
import { initialsOf } from "@/features/rewards/engine/honors"
import { isHonored } from "@/features/rewards/honors"
import { streakView } from "@/features/rewards/streak"
import { requireUser } from "@/lib/auth"
import { myProfile } from "@/features/identity/employees"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { firstBackOfficeHref } from "@/lib/navigation"
import { permissionsOf } from "@/lib/permissions"
import { passwordLoginEnabled } from "@/lib/env"
import { ChangePasswordRow } from "@/features/auth/components/change-password"
import { localDate } from "@/lib/time"

export const metadata: Metadata = { title: "Tôi" }

/**
 * SCR-009 — Tôi (cài đặt cá nhân); Báo lỗi chấm công (FR-029, M7-04 — `?report=1` mở sẵn). Kết nối Telegram (M8-01) sắp có.
 * PO 17/11: đầu trang = avatar (khung vinh danh 💎 khi đạt Kim cương — FR-051) + tên + "Vị trí · Phòng ban · Công ty";
 * thông tin công việc chi tiết sang SCR-027 `/me/work`.
 */
export default async function MePage({ searchParams }: PageProps<"/me">) {
  const user = await requireUser()
  const openReport = (await searchParams).report === "1"
  const backOffice = firstBackOfficeHref(permissionsOf(user))
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const [profile, honored, streak] = await Promise.all([
    myProfile(db, user.id),
    isHonored(db, { userId: user.id, today, timeZone: env.APP_TIMEZONE }).catch(() => false), // lỗi tính hạng không chặn trang Tôi
    streakView(db, { userId: user.id, today, timeZone: env.APP_TIMEZONE }).catch(() => null),
  ])
  const unit = [profile?.department, profile?.company].filter(Boolean).join(" · ")
  const extraRoles = user.roles.filter((r) => r !== "EMPLOYEE") // quyền đặc biệt; "Nhân viên" đã thể hiện bằng vị trí
  const rows = [
    { href: "/me/work", icon: BriefcaseBusiness, label: "Thông tin công việc", note: profile && !profile.onboarded ? "Chờ HR hoàn tất" : "" },
    { href: "/me/device", icon: Smartphone, label: "Thiết bị của tôi", note: "" },
    { href: "/me/calendar", icon: CalendarDays, label: "Lịch công của tôi", note: "" },
    { href: "/policy", icon: FileCheck, label: "Quy tắc, nội quy & điều khoản dữ liệu", note: "" },
  ]
  return (
    <>
      <div className="flex items-center gap-4">
        <HonorAvatar initials={initialsOf(user.fullName)} honored={honored} size="lg" />
        <div className="flex min-w-0 flex-col gap-1.5">
          {/* PO 17/11: 🔥 + số chuỗi sau tên (kiểu streak của mạng xã hội) — chỉ khi chuỗi đã bắt đầu (≥ 3 ngày liên tiếp) */}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{user.fullName}</h1>
            {streak?.started && (
              <Link
                href="/rewards"
                className="flex shrink-0 items-center gap-0.5 text-lg font-extrabold text-reward tabular-nums"
                aria-label={`Chuỗi ${streak.current} ngày đúng giờ liên tiếp`}
              >
                <Flame className="size-5 fill-reward" aria-hidden />
                {streak.current}
              </Link>
            )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{profile?.position ?? user.roleNames.EMPLOYEE ?? "Nhân viên"}</Badge>
            {extraRoles.map((r) => (
              <Badge key={r}>{user.roleNames[r] ?? r}</Badge>
            ))}
            {unit && <span className="truncate text-sm text-muted-foreground">{unit}</span>}
          </div>
          {/* Huy hiệu kim cương đã có trên avatar — link chỉ chữ (PO 17/11: không lặp hai hình kim cương) */}
          {honored && (
            <Link href="/rewards/honors" className="w-fit text-xs font-semibold text-primary underline-offset-4 hover:underline">
              Được vinh danh chuyên cần tháng này ›
            </Link>
          )}
        </div>
      </div>

      {backOffice && (
        <Link href={backOffice}>
          <Card className="transition-colors hover:bg-muted/50">
            <CardContent className="flex items-center gap-3">
              <LayoutDashboard className="size-5 text-primary" aria-hidden />
              <span className="flex-1 font-medium">Khu quản lý</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </CardContent>
          </Card>
        </Link>
      )}

      <Card>
        <CardContent className="flex flex-col divide-y">
          {rows.map((r) => (
            <Link key={r.href} href={r.href} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <r.icon className="size-5 text-muted-foreground" aria-hidden />
              <span className="flex-1">{r.label}</span>
              <span className="text-xs text-muted-foreground">{r.note}</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          ))}
          <div className="flex items-center gap-3 py-3">
            <MessageCircle className="size-5 text-muted-foreground" aria-hidden />
            <span className="flex-1">Kết nối Telegram</span>
            <span className="text-xs text-muted-foreground">Sắp có (M8-01)</span>
          </div>
          {passwordLoginEnabled() && <ChangePasswordRow />}
          <div className="last:[&>button]:pb-0">
            <ErrorReportDialog defaultOpen={openReport} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center justify-between gap-3">
          <span>Giao diện</span>
          <ThemeSwitch />
        </CardContent>
      </Card>

      <a href="/api/auth/logout" className="flex items-center justify-center gap-2 py-3 font-medium text-destructive">
        <LogOut className="size-4" aria-hidden /> Đăng xuất
      </a>
    </>
  )
}
