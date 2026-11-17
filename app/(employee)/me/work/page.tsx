import type { Metadata } from "next"
import Link from "next/link"
import { BadgeCheck, Building2, BriefcaseBusiness, ChevronLeft, Hash, Mail, UserCheck, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { myProfile } from "@/features/identity/employees"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { cn } from "@/lib/utils"

const screen = EMPLOYEE_SCREENS.work!
export const metadata: Metadata = { title: screen.title }

/** SCR-027 — Thông tin công việc (FR-048, chỉ xem): tách khỏi SCR-009 theo góp ý PO 17/11 để trang Tôi gọn. */
export default async function WorkInfoPage() {
  const user = await requireUser()
  const p = await myProfile(db, user.id)
  const rows = [
    { icon: Mail, label: "Email", value: user.email },
    { icon: Building2, label: "Công ty", value: p?.company ?? null },
    { icon: Users, label: "Phòng ban", value: p?.department ?? null },
    { icon: BriefcaseBusiness, label: "Vị trí", value: p?.position ?? null },
    { icon: UserCheck, label: "Manager", value: p?.manager ?? null },
    { icon: Hash, label: "Mã nhân viên", value: p?.employeeCode ?? null },
  ]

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

      <Card className="gap-0 py-0">
        <dl className="divide-y">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3 px-4 py-3">
              <r.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <dt className="w-24 shrink-0 text-sm text-muted-foreground">{r.label}</dt>
              <dd className={cn("min-w-0 flex-1 truncate text-right text-sm font-medium", !r.value && "font-normal text-muted-foreground")} title={r.value ?? undefined}>
                {r.value ?? "Chưa cập nhật"}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <BadgeCheck className="size-3.5" aria-hidden /> HR cập nhật khi onboarding — sai thì báo HR
      </p>
    </>
  )
}
