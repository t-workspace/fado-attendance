import type { Metadata } from "next"
import Link from "next/link"
import { BadgeCheck, BriefcaseBusiness, ChevronLeft, Mail } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatYmd } from "@/features/attendance/engine/workday"
import { myProfile } from "@/features/identity/employees"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { cn } from "@/lib/utils"

const screen = EMPLOYEE_SCREENS.work!
export const metadata: Metadata = { title: screen.title }

/** Một ô "nhãn — giá trị" của thẻ (kẻ dưới, giá trị canh phải — theo mẫu PO 18/11/2026). */
function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-3 last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 text-right text-sm font-medium", !value && "font-normal text-muted-foreground")}>{value ?? "Chưa cập nhật"}</dd>
    </div>
  )
}

/**
 * SCR-027 — Thông tin công việc (FR-048, chỉ xem). ADR-020: một người có thể nhiều phân công (công ty × phòng ban × vị trí), mỗi
 * phân công một thẻ "Công việc & tổ chức" — phân công chính trước. Bộ phận = phòng ban con.
 */
export default async function WorkInfoPage() {
  const user = await requireUser()
  const p = await myProfile(db, user.id)
  const assignments = p?.assignments ?? []

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/me" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về trang Tôi">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
        {p && !p.onboarded && (
          <Badge variant="warning" className="ml-auto">
            Chờ HR hoàn tất
          </Badge>
        )}
      </div>

      <Card className="flex-row items-center gap-3 px-4 py-3">
        <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="text-sm text-muted-foreground">Email</span>
        <span className="ml-auto truncate text-sm font-medium">{user.email}</span>
      </Card>

      {assignments.length === 0 && (
        <Card className="px-4 py-6 text-center text-sm text-muted-foreground">HR chưa cập nhật công ty, phòng ban, vị trí của bạn.</Card>
      )}

      {assignments.map((a) => (
        <Card key={a.id} className="gap-0 overflow-hidden py-0">
          <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-3">
            <BriefcaseBusiness className="size-4 text-primary" aria-hidden />
            <h2 className="text-sm font-semibold uppercase tracking-wide">Công việc & tổ chức</h2>
            <span className="ml-auto flex min-w-0 items-center gap-1.5">
              {a.position && <span className="truncate text-sm text-muted-foreground">{a.position}</span>}
              {assignments.length > 1 && a.isPrimary && <Badge variant="info">Chính</Badge>}
            </span>
          </div>
          <dl className="grid px-4 sm:grid-cols-2 sm:gap-x-8">
            <Row label="Mã nhân viên" value={p?.employeeCode ?? null} />
            <Row label="Công ty" value={a.company} />
            <Row label="Phòng ban" value={a.department} />
            <Row label="Bộ phận" value={a.division} />
            <Row label="Quản lý trực tiếp" value={a.manager} />
            <Row label="Loại hình lao động" value={a.employmentType} />
            <Row label="Ngày vào làm" value={a.startDate ? formatYmd(a.startDate, false) : null} />
            <Row label="Nơi làm việc" value={a.workLocation} />
          </dl>
        </Card>
      ))}

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <BadgeCheck className="size-3.5" aria-hidden /> HR cập nhật khi onboarding — sai thì báo HR
      </p>
    </>
  )
}
