"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Clock, FileText, Trophy, User } from "lucide-react"
import { EMPLOYEE_TABS } from "@/lib/navigation"
import { cn } from "@/lib/utils"

const ICONS = { clock: Clock, trophy: Trophy, file: FileText, user: User }

/** Thanh điều hướng dưới của app nhân viên — STYLE_DESIGN.md §2, §4 (vùng chạm 56px). */
export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-[480px] grid-cols-4">
        {EMPLOYEE_TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href)
          const Icon = ICONS[t.icon]
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted-foreground",
                  active && "text-primary",
                )}
              >
                <Icon className="size-[22px]" aria-hidden />
                {t.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
