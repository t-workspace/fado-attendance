import { BottomNav } from "@/components/bottom-nav"
import { requireUser } from "@/lib/auth"

/** App nhân viên — mobile-first, tối đa 480px, thanh điều hướng dưới (STYLE_DESIGN.md §4). */
export default async function EmployeeLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser()
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 pt-4 pb-28">{children}</main>
      <BottomNav exempt={!!user.attendanceExempt} />
    </div>
  )
}
