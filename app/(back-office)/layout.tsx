import { AppSidebar } from "@/components/app-sidebar"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { requireRole } from "@/lib/auth"
import { BACK_OFFICE_ROLES } from "@/lib/rbac"

/** Khu HR / Admin / Quầy Solace — sidebar + header (STYLE_DESIGN.md §2, §4). */
export default async function BackOfficeLayout({ children }: LayoutProps<"/">) {
  const user = await requireRole(...BACK_OFFICE_ROLES)
  return (
    <SidebarProvider>
      <AppSidebar roles={user.roles} />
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
