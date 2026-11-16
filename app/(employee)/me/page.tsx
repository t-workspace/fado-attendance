import type { Metadata } from "next"
import Link from "next/link"
import {
  Building2,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  FileCheck,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Smartphone,
  UserCheck,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ThemeSwitch } from "@/components/theme-switch"
import { ErrorReportDialog } from "@/features/attendance/components/error-report-dialog"
import { requireUser } from "@/lib/auth"
import { myProfile } from "@/features/identity/employees"
import { db } from "@/lib/db"
import { firstBackOfficeHref } from "@/lib/navigation"
import { permissionsOf } from "@/lib/permissions"
import { ROLE_LABELS } from "@/lib/rbac"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Tôi" }

/** "Quản lý Solace Thử" → "QT" (chữ đầu của từ đầu và từ cuối) */
const initials = (name: string) => {
  const w = name.trim().split(/\s+/)
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? (w.at(-1)?.[0] ?? "") : "")).toUpperCase()
}

/** SCR-009 — Tôi (cài đặt cá nhân); Báo lỗi chấm công (FR-029, M7-04 — `?report=1` mở sẵn). Kết nối Telegram (M8-01) sắp có. */
export default async function MePage({ searchParams }: PageProps<"/me">) {
  const user = await requireUser()
  const openReport = (await searchParams).report === "1"
  const backOffice = firstBackOfficeHref(permissionsOf(user))
  const profile = await myProfile(db, user.id)
  const work = [
    { icon: Building2, label: "Công ty", value: profile?.company ?? null },
    { icon: Users, label: "Phòng ban", value: profile?.department ?? null },
    { icon: BriefcaseBusiness, label: "Vị trí", value: profile?.position ?? null },
    { icon: UserCheck, label: "Manager", value: profile?.manager ?? null },
  ]
  const rows = [
    { href: "/me/device", icon: Smartphone, label: "Thiết bị của tôi", note: "" },
    { href: "/me/calendar", icon: CalendarDays, label: "Lịch công của tôi", note: "" },
    { href: "/policy", icon: FileCheck, label: "Quy tắc, nội quy & điều khoản dữ liệu", note: "" },
  ]
  return (
    <>
      <div className="flex items-center gap-3">
        <div aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
          {initials(user.fullName)}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{user.fullName}</h1>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {user.roles.map((r) => (
              <Badge key={r} variant={r === "EMPLOYEE" ? "secondary" : "default"}>
                {ROLE_LABELS[r]}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* FR-048 — thông tin công việc do HR cập nhật khi onboarding (chỉ xem) */}
      <Card className="gap-0 py-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Thông tin công việc</h2>
          {profile && !profile.onboarded && <Badge variant="warning">Chờ HR hoàn tất</Badge>}
        </div>
        <dl className="grid grid-cols-2">
          {work.map((w, i) => (
            <div key={w.label} className={cn("flex min-w-0 gap-2.5 px-4 py-3", i % 2 === 1 && "border-l", i >= 2 && "border-t")}>
              <w.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{w.label}</dt>
                <dd className={cn("truncate text-sm font-medium", !w.value && "font-normal text-muted-foreground")} title={w.value ?? undefined}>
                  {w.value ?? "Chưa cập nhật"}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </Card>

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
