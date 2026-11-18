import type { Metadata } from "next"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CompanyCatalog, DepartmentCatalog, NameCatalog, WorkLocationCatalog } from "@/features/identity/components/org-catalogs"
import { listEmployees, listOrganization } from "@/features/identity/employees"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { findBackOfficeScreen } from "@/lib/navigation"
import { cn } from "@/lib/utils"

const screen = findBackOfficeScreen("/hr/organization")
export const metadata: Metadata = { title: screen.title }

const TABS = [
  { key: "companies", label: "Công ty", hint: "Công ty mẹ / con (VD Fado Group → Woka). Một nhân viên có thể thuộc nhiều công ty. Giờ làm, IP văn phòng, lịch lễ dùng chung." },
  { key: "departments", label: "Phòng ban", hint: "Thuộc một công ty; bộ phận là phòng ban con (VD Phòng Công nghệ › AI Automation). Trưởng phòng được gợi ý làm quản lý." },
  { key: "positions", label: "Vị trí", hint: "Chỉ là chức danh để dễ nhìn, dễ lọc — không cấp quyền gì. Dùng chung mọi công ty." },
  { key: "locations", label: "Nơi làm việc", hint: "Văn phòng / địa điểm làm việc, hiện ở thông tin công việc của nhân viên." },
] as const

/** SCR-025 — HR: danh mục tổ chức (UC-023 · FR-048; API-059 → API-064; PER-022; ADR-020). `?tab=companies|departments|positions|locations` */
export default async function OrganizationPage({ searchParams }: PageProps<"/hr/organization">) {
  await requirePermission("employee.manage")
  const sp = await searchParams
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0]
  const [org, all] = await Promise.all([listOrganization(db), tab.key === "departments" ? listEmployees(db) : []])
  const people = all.map((u) => ({ id: u.id, name: u.fullName }))

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">Danh mục dùng khi onboarding nhân viên. Mục còn người dùng thì không xoá được.</p>
      </div>
      <nav aria-label="Danh mục" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/hr/organization?tab=${t.key}`}
            aria-current={tab.key === t.key ? "page" : undefined}
            className={cn(
              "flex h-8 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors",
              tab.key === t.key && "bg-background text-foreground shadow-sm",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle>{tab.label}</CardTitle>
          <CardDescription>{tab.hint}</CardDescription>
        </CardHeader>
        <CardContent>
          {tab.key === "companies" && <CompanyCatalog org={org} />}
          {tab.key === "positions" && <NameCatalog kind="position" rows={org.positions} />}
          {tab.key === "departments" && <DepartmentCatalog org={org} people={people} />}
          {tab.key === "locations" && <WorkLocationCatalog rows={org.workLocations} />}
        </CardContent>
      </Card>
    </div>
  )
}
