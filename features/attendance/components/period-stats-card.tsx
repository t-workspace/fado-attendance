import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatNumber } from "../engine/timesheet"
import type { MyPeriodStats } from "../period-stats"

const dm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`

/**
 * SCR-002 — thống kê gọn kỳ công đang mở (PO 17/11): giờ làm · công · thiếu công · phép đã dùng trong năm.
 * Một hàng 4 ô số lớn + nhãn nhỏ; thiếu công > 0 màu `warning`, = 0 màu `success` (có chữ, không chỉ màu).
 */
export function PeriodStatsCard({ stats }: { stats: MyPeriodStats }) {
  const tiles = [
    { label: "Giờ làm", value: formatNumber(Math.round((stats.workMinutes / 60) * 10) / 10), unit: "giờ", tone: "" },
    { label: "Công", value: formatNumber(stats.credit), unit: "công", tone: "" },
    {
      label: "Thiếu công",
      value: formatNumber(stats.missingCredit),
      unit: "công",
      tone: stats.missingCredit > 0 ? "text-warning" : "text-success",
    },
    { label: `Phép ${stats.to.slice(0, 4)}`, value: formatNumber(stats.leaveDaysYear), unit: "ngày", tone: "" },
  ]
  return (
    <Card className="gap-3 py-4">
      <CardContent className="flex flex-col gap-3">
        <Link href="/me/calendar" className="flex items-center justify-between text-xs text-muted-foreground hover:text-foreground">
          <span>
            Kỳ công {dm(stats.from)} – {dm(stats.to)}
          </span>
          <span className="flex items-center gap-0.5 font-medium text-primary">
            Lịch công <ChevronRight className="size-3.5" aria-hidden />
          </span>
        </Link>
        <dl className="grid grid-cols-4 divide-x">
          {tiles.map((t) => (
            // dt trước dd trong DOM (ngữ nghĩa), hiển thị số trên nhãn bằng flex-col-reverse
            <div key={t.label} className="flex min-w-0 flex-col-reverse items-center gap-1 px-1 text-center">
              <dt className="truncate text-[11px] text-muted-foreground">
                {t.label} <span className="sr-only">({t.unit})</span>
              </dt>
              <dd className={cn("text-xl leading-none font-bold tabular-nums", t.tone)}>{t.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
