import { AppSidebar } from "@/components/app-sidebar"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { requireRole } from "@/lib/auth"
import { countPendingDevices } from "@/features/devices/queries"
import { countPendingRequests } from "@/features/requests/requests"
import { countOpenErrorReports } from "@/features/attendance/error-reports"
import { countPendingOnboarding } from "@/features/identity/employees"
import { db } from "@/lib/db"
import { can, permissionsOf } from "@/lib/permissions"
import { BACK_OFFICE_ROLES } from "@/lib/rbac"

/** Khu quản lý (menu theo quyền — lib/permissions.ts) — sidebar + header (STYLE_DESIGN.md §2, §4). */
export default async function BackOfficeLayout({ children }: LayoutProps<"/">) {
  const user = await requireRole(...BACK_OFFICE_ROLES)
  // Số đếm hàng chờ trên menu (STYLE_DESIGN §6): đơn chờ manager duyệt (BR-034); người chờ onboarding, thiết bị, báo lỗi
  const counts: Record<string, number> = {}
  if (can(user, "request.review")) counts["/team/requests"] = await countPendingRequests(db, user.id)
  if (can(user, "employee.manage")) counts["/hr/employees"] = await countPendingOnboarding(db)
  if (can(user, "device.review")) counts["/hr/devices"] = await countPendingDevices()
  if (can(user, "incident.manage")) counts["/hr/incidents"] = await countOpenErrorReports(db)
  return (
    <SidebarProvider>
      <AppSidebar permissions={permissionsOf(user)} counts={counts} />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger aria-label="Mở/đóng menu" />
          <Separator orientation="vertical" className="h-5" />
          <span className="text-sm text-muted-foreground">{user.fullName}</span>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
