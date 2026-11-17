import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { HonorBoard } from "@/features/rewards/components/honor-board"
import { HonorVisibility } from "@/features/rewards/components/honor-visibility"
import { getHonorBoard } from "@/features/rewards/honors"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.honors!
export const metadata: Metadata = { title: screen.title }

const monthTitle = (month: string) => `Tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`
const dm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`

/**
 * SCR-026 — Vinh danh tháng (UC-007 · FR-051; BR-037; API-065, API-066). Đề bài: "không so sánh hơn thua, hàng tháng tự
 * vinh danh người chuyên cần nhất" ⇒ mọi người đạt 💎 Kim cương (v2: ≥ 90% đúng giờ), ABC, không thứ hạng, không hiện người không đạt.
 * PO 17/11 lần 6: mỗi tháng một bản ghi nhận (`HonorBoard`) — tiêu chí nằm trong thẻ; danh sách một cột, ô tìm, Xem thêm.
 */
export default async function HonorsPage() {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const [board, me] = await Promise.all([
    getHonorBoard(db, { today, timeZone: env.APP_TIMEZONE, meId: user.id }),
    db.user.findUnique({ where: { id: user.id }, select: { honorHidden: true, attendanceExempt: true } }),
  ])
  const { current, closed } = board

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/rewards" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về Thành tích">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
      </div>

      <HonorBoard
        month={monthTitle(current.month)}
        asOf={dm(today)}
        diamondRate={current.diamondRate}
        status="Tạm tính"
        honorees={current.honorees}
        diamondCount={current.diamondCount}
        hiddenCount={current.hiddenCount}
      />
      {closed && (
        <HonorBoard
          month={monthTitle(closed.month)}
          diamondRate={closed.diamondRate}
          status="Đã chốt"
          closed
          honorees={closed.honorees}
          diamondCount={closed.diamondCount}
          hiddenCount={closed.hiddenCount}
        />
      )}

      <p className="text-center text-xs text-muted-foreground">Không xếp hạng — tên xếp theo ABC.</p>

      {me && !me.attendanceExempt && <HonorVisibility hidden={me.honorHidden} />}
    </>
  )
}
