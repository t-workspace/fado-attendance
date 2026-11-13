import type { Metadata } from "next"
import Link from "next/link"
import { ComingSoon } from "@/components/coming-soon"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { requireRole } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = findBackOfficeScreen("/hr/timesheet")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-015 — bảng công tháng (M9-04). Trong lúc chờ: danh sách người để mở SCR-016 (chi tiết ngày, ví, điều chỉnh điểm — M4-06).
 */
export default async function Page() {
  await requireRole("HR")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const people = await db.user.findMany({
    where: { attendanceExempt: false },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, email: true },
  })
  return (
    <div className="flex flex-col gap-4">
      <ComingSoon screen={screen} />
      <Card>
        <CardHeader>
          <CardTitle>Chi tiết ngày & ví điểm</CardTitle>
          <CardDescription>Chọn một người để xem ngày công hôm nay, lịch sử điểm và điều chỉnh điểm tay.</CardDescription>
        </CardHeader>
        <CardContent>
          {people.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có nhân viên nào.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {people.map((p) => (
                <li key={p.id}>
                  <Link href={`/hr/timesheet/${p.id}/${today}`} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm hover:bg-muted">
                    <span className="font-medium">{p.fullName}</span>
                    <span className="text-muted-foreground">{p.email}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
