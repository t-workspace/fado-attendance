import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CreateUserButton } from "@/features/identity/components/account-forms"
import { EmployeeList } from "@/features/identity/components/employee-list"
import { listEmployees, listOrganization } from "@/features/identity/employees"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { findBackOfficeScreen } from "@/lib/navigation"
import { can } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { Pagination } from "@/components/pagination"
import { PAGE_SIZE, pageHref, pageParam, paginate } from "@/lib/pagination"

const screen = findBackOfficeScreen("/hr/employees")
export const metadata: Metadata = { title: screen.title }

const FILTERS = [
  { key: "pending", label: "Chờ onboarding" },
  { key: "no-device", label: "Chưa đăng ký thiết bị" },
  { key: "all", label: "Tất cả" },
] as const
type FilterKey = (typeof FILTERS)[number]["key"]

/**
 * SCR-024 — HR: Nhân viên (UC-023 · FR-048, FR-055; BR-034, BR-035, BR-001; API-057, API-058, API-069, API-078, API-073; PER-022).
 * Tài khoản mới (HR / Admin tạo, hoặc SSO lần đầu ở Phase chính thức) hiện ở "Chờ onboarding"; bấm một người → phân công (công ty,
 * phòng ban / bộ phận, vị trí, quản lý trực tiếp — nhiều phân công được, ADR-020), mã NV, miễn chấm công → "Hoàn tất onboarding".
 * `?f=pending|no-device|all&q=`
 */
export default async function EmployeesPage({ searchParams }: PageProps<"/hr/employees">) {
  const me = await requirePermission("employee.manage")
  const sp = await searchParams
  const [all, org] = await Promise.all([listEmployees(db), listOrganization(db)])
  const count: Record<FilterKey, number> = {
    pending: all.filter((u) => !u.onboardedAt).length,
    "no-device": all.filter((u) => u.onboardedAt && !u.hasDevice && !u.attendanceExempt).length,
    all: all.length,
  }
  const f: FilterKey = FILTERS.find((x) => x.key === sp.f)?.key ?? (count.pending ? "pending" : "all")
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : ""

  const positionName = new Map(org.positions.map((p) => [p.id, p.name]))
  const people = all.map((u) => {
    const pos = u.assignments[0]?.positionId
    return { id: u.id, name: pos ? `${u.fullName} — ${positionName.get(pos)}` : u.fullName }
  })
  const needle = q.toLowerCase()
  const rows = all
    .filter((u) => (f === "pending" ? !u.onboardedAt : f === "no-device" ? u.onboardedAt && !u.hasDevice && !u.attendanceExempt : true))
    .filter((u) => !needle || [u.fullName, u.email, u.employeeCode ?? ""].some((s) => s.toLowerCase().includes(needle)))
  // Lọc tại server rồi phân trang 20 người (quy ước lib/pagination.ts); đổi bộ lọc / tìm → về trang 1
  const list = paginate(rows, pageParam(sp.page), PAGE_SIZE.table)
  const href = (key: FilterKey) => `/hr/employees?f=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
          <p className="text-muted-foreground">
            Tài khoản mới nằm ở &ldquo;Chờ onboarding&rdquo;. Thêm phân công (công ty, phòng ban / bộ phận, vị trí, quản lý trực tiếp — một người
            có thể nhiều công ty, nhiều vị trí) rồi bấm &ldquo;Hoàn tất onboarding&rdquo; — sau đó nhân viên đăng ký thiết bị chấm công được. Danh
            mục ở mục <Link href="/hr/organization" className="font-medium text-primary underline-offset-4 hover:underline">Tổ chức</Link>. Vai trò
            (HR, BOD, Admin, Nhân viên Solace) do Admin gán.
          </p>
        </div>
        {can(me, "user.create") && <CreateUserButton label="Thêm nhân viên" />}
      </div>

      <Card>
        <CardHeader className="gap-3">
          <nav aria-label="Lọc" className="flex flex-wrap gap-1">
            {FILTERS.map((x) => (
              <Link
                key={x.key}
                href={href(x.key)}
                aria-current={f === x.key ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted",
                  f === x.key && "bg-muted text-foreground",
                )}
              >
                {x.label}
                <Badge variant={x.key === "pending" && count.pending > 0 ? "warning" : "secondary"}>{count[x.key]}</Badge>
              </Link>
            ))}
          </nav>
          <form method="get" className="flex gap-2">
            <input type="hidden" name="f" value={f} />
            <Label htmlFor="emp-q" className="sr-only">Tìm nhân viên</Label>
            <Input id="emp-q" name="q" defaultValue={q} placeholder="Tìm theo tên, email, mã NV" className="h-9 sm:max-w-xs" />
            <Button type="submit" variant="outline" className="h-9">Lọc</Button>
          </form>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {q ? `Không có ai khớp "${q}".` : f === "pending" ? "Không còn ai chờ onboarding." : f === "no-device" ? "Mọi người đã đăng ký thiết bị." : "Chưa có ai."}
            </p>
          ) : (
            <>
              <EmployeeList rows={list.items} org={org} people={people} meId={me.id} />
              <Pagination
                className="mt-3"
                page={list.page}
                pages={list.pages}
                total={list.total}
                pageSize={list.pageSize}
                href={(p) => pageHref("/hr/employees", { f, q }, p)}
                label="Trang danh sách nhân viên"
                unit="người"
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
