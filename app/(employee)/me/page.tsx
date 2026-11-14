import type { Metadata } from "next"
import Link from "next/link"
import { CalendarDays, ChevronRight, Clock, FileCheck, LayoutDashboard, LogOut, MessageCircle, Smartphone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ThemeSwitch } from "@/components/theme-switch"
import { ErrorReportDialog } from "@/features/attendance/components/error-report-dialog"
import { requireUser } from "@/lib/auth"
import { BACK_OFFICE_ROLES, hasRole, ROLE_LABELS } from "@/lib/rbac"

export const metadata: Metadata = { title: "Tôi" }

/** SCR-009 — Tôi (cài đặt cá nhân); Báo lỗi chấm công (FR-029, M7-04 — `?report=1` mở sẵn). Kết nối Telegram (M8-01) sắp có. */
export default async function MePage({ searchParams }: PageProps<"/me">) {
  const user = await requireUser()
  const openReport = (await searchParams).report === "1"
  const rows = [
    { href: "/me/device", icon: Smartphone, label: "Thiết bị của tôi", note: "" },
    { href: "/me/calendar", icon: CalendarDays, label: "Lịch công của tôi", note: "" },
    { href: "/policy?tab=rules", icon: Clock, label: "Quy tắc chấm công", note: "" },
    { href: "/policy?tab=policy", icon: FileCheck, label: "Nội quy & điều khoản dữ liệu", note: "" },
  ]
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{user.fullName}</h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {user.roles.map((r) => (
            <Badge key={r} variant={r === "EMPLOYEE" ? "secondary" : "default"}>
              {ROLE_LABELS[r]}
            </Badge>
          ))}
        </div>
      </div>

      {hasRole(user, ...BACK_OFFICE_ROLES) && (
        <Link href={hasRole(user, "HR") ? "/hr/devices" : hasRole(user, "ADMIN") ? "/admin/users" : "/solace/counter"}>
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
