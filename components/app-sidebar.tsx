"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, Fingerprint } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { BACK_OFFICE_GROUPS } from "@/lib/navigation"
import type { Permission } from "@/lib/permissions"

/** Menu khu quản lý — nhóm theo việc, chỉ hiện màn hình người dùng có quyền (quyền thật kiểm ở server — lib/permissions.ts). */
export function AppSidebar({ permissions, counts = {} }: { permissions: Permission[]; counts?: Record<string, number> }) {
  const pathname = usePathname()
  const groups = BACK_OFFICE_GROUPS.map((g) => ({ ...g, items: g.items.filter((s) => permissions.includes(s.permission)) })).filter(
    (g) => g.items.length > 0,
  )
  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <div className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Fingerprint className="size-5" aria-hidden />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Fado Chấm công</p>
            <p className="text-xs text-muted-foreground">Khu quản lý</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((s) => (
                    <SidebarMenuItem key={s.href}>
                      <SidebarMenuButton isActive={pathname === s.href} render={<Link href={s.href} />}>
                        <span>{s.title}</span>
                      </SidebarMenuButton>
                      {!!counts[s.href] && (
                        <SidebarMenuBadge aria-label={`${counts[s.href]} việc chờ xử lý`}>{counts[s.href]}</SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link href="/" />}>
              <ArrowLeft aria-hidden />
              <span>Về app chấm công</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
