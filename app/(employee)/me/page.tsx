import type { Metadata } from "next"
import Link from "next/link"
import { CalendarDays, ChevronRight, FileCheck, LayoutDashboard, LogOut, MessageCircle, Smartphone, TriangleAlert } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ThemeSwitch } from "@/components/theme-switch"
import { requireUser } from "@/lib/auth"
import { BACK_OFFICE_ROLES, hasRole, ROLE_LABELS } from "@/lib/rbac"

export const metadata: Metadata = { title: "Tôi" }

/** SCR-009 — Tôi (cài đặt cá nhân). Kết nối Telegram (M8-01), Báo lỗi chấm công (M7-04) sắp có. */
export default async function MePage() {
  const user = await requireUser()
  const rows = [
    { href: "/me/device", icon: Smartphone, label: "Thiết bị của tôi", note: "Sắp có" },
    { href: "/me/calendar", icon: CalendarDays, label: "Lịch công của tôi", note: "Sắp có" },
    { href: "/policy", icon: FileCheck, label: "Nội quy & điều khoản dữ liệu", note: "Sắp có" },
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
          <div className="flex items-center gap-3 py-3 last:pb-0">
            <TriangleAlert className="size-5 text-muted-foreground" aria-hidden />
            <span className="flex-1">Báo lỗi chấm công</span>
            <span className="text-xs text-muted-foreground">Sắp có (M7-04)</span>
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
