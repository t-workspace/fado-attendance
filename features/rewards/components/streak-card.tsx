import { Check, Flame, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { StreakView } from "../streak"
import { formatPoints } from "../labels"

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7"]

const MARK_LABEL = { on: "Đúng giờ", hold: "Giữ chuỗi", break: "Đứt chuỗi", pending: "Hôm nay", future: "Chưa tới", none: "Chưa dùng app", off: "Ngày nghỉ" } as const

/**
 * FR-016 — thẻ 🔥 chuỗi đúng giờ (SCR-002, SCR-006): số ngày lớn, mốc tiếp theo + thanh tiến, dải T2–T7 hai tuần
 * (STYLE_DESIGN §6: ✓ đúng giờ, ● giữ chuỗi, ✕ đứt, trống tương lai). Màu `--reward`, không dùng đỏ cho đứt chuỗi (§9).
 */
export function StreakCard({ streak, today }: { streak: Pick<StreakView, "current" | "prevLevel" | "next" | "strip">; today: string }) {
  const { current, next, prevLevel } = streak
  const span = next ? next.level - prevLevel : 1
  const progress = next ? Math.min(100, Math.max(0, ((current - prevLevel) / span) * 100)) : 100

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="flex items-baseline gap-2 text-reward">
            <Flame className="size-6 self-center" aria-hidden />
            <span className="text-3xl font-extrabold tabular-nums">{current}</span>
            <span className="font-semibold">ngày đúng giờ</span>
          </span>
          <Badge className="bg-reward/15 text-reward">Chuỗi đúng giờ</Badge>
        </div>
        {next && (
          <>
            <p className="text-sm text-muted-foreground">
              {current === 0 ? `Đến đúng giờ ${next.remaining} ngày liên tiếp để nhận ` : `Còn ${next.remaining} ngày tới mốc ${next.level}: `}
              <b className="text-foreground">+{formatPoints(next.points)} điểm</b>
            </p>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`Tiến tới mốc ${next.level}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <div className="h-full rounded-full bg-reward transition-[width] duration-200" style={{ width: `${progress}%` }} />
            </div>
          </>
        )}
        <div className="grid grid-cols-[auto_repeat(6,1fr)] items-center gap-x-2 gap-y-1.5 text-center text-xs">
          <span />
          {WEEKDAYS.map((d) => (
            <span key={d} className="text-muted-foreground">
              {d}
            </span>
          ))}
          {streak.strip.map((week, i) => (
            <WeekRow key={week[0]!.date} label={i === 0 ? "Tuần trước" : "Tuần này"} week={week} today={today} />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function WeekRow({ label, week, today }: { label: string; week: StreakView["strip"][number]; today: string }) {
  return (
    <>
      <span className="text-left text-muted-foreground">{label}</span>
      {week.map((c) => (
        <span
          key={c.date}
          title={`${c.date.slice(8, 10)}/${c.date.slice(5, 7)} — ${MARK_LABEL[c.mark]}`}
          className={cn(
            "mx-auto flex size-7 items-center justify-center rounded-full border",
            c.mark === "on" && "border-reward bg-reward text-reward-foreground",
            c.mark === "hold" && "border-reward/50 text-reward",
            c.mark === "break" && "border-border text-muted-foreground",
            (c.mark === "future" || c.mark === "none") && "border-dashed border-border",
            c.mark === "off" && "border-transparent bg-muted text-muted-foreground",
            c.date === today && "ring-2 ring-ring/40",
          )}
        >
          {c.mark === "on" && <Check className="size-4" aria-hidden />}
          {c.mark === "hold" && <span aria-hidden>●</span>}
          {c.mark === "break" && <X className="size-4" aria-hidden />}
          {c.mark === "off" && <span aria-hidden>–</span>}
          <span className="sr-only">{MARK_LABEL[c.mark]}</span>
        </span>
      ))}
    </>
  )
}
