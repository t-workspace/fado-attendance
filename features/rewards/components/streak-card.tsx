import { Check, Flame } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { StreakView } from "../streak"
import { formatPoints } from "../labels"

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7"]

const MARK_LABEL = {
  on: "Đúng giờ — cộng chuỗi",
  hold: "Giữ chuỗi (phép, lễ, công tác…)",
  freeze: "❄️ Đóng băng — chuỗi được giữ (1 lần/tháng)",
  checked: "Đã chấm công — chuỗi bắt đầu lại",
  missed: "Chưa chấm",
  pending: "Hôm nay",
  future: "Chưa tới",
  none: "Chưa dùng app",
  off: "Ngày nghỉ",
} as const

/**
 * FR-016 — thẻ **Chuỗi 🔥** (SCR-002, SCR-006). PO 17/11 (quy tắc v2): chuỗi bắt đầu từ ngày đúng giờ liên tiếp thứ 3 — trước
 * đó ngọn lửa xám + "thêm N ngày để bắt đầu chuỗi"; đã bắt đầu thì lửa cam + một dòng "+10 điểm mỗi ngày · mốc 15: +150 (còn 3)".
 * Không thanh tiến độ (thanh duy nhất của trang thuộc thẻ Chuyên cần tháng — hai khái niệm khác hình dạng để khỏi nhầm).
 * Dải T2–T7 (STYLE_DESIGN §9.2): 🔥 = đúng giờ, 🔥 mờ = giữ chuỗi; ❄️ = đóng băng (1 lần/tháng, PO 18/11); ✓ xanh lá = đã chấm
 * nhưng chuỗi bắt đầu lại; "–" = chưa chấm.
 */
export function StreakCard({
  streak,
  today,
}: {
  streak: Pick<StreakView, "current" | "started" | "startDays" | "dailyPoints" | "next" | "strip"> & Partial<Pick<StreakView, "freezeUsed">>
  today: string
}) {
  const { current, started, startDays, dailyPoints, next } = streak

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <p className={cn("flex items-baseline gap-2", started ? "text-reward" : "text-muted-foreground")}>
            <Flame className={cn("size-6 self-center", started && "fill-reward/20")} aria-hidden />
            <span className="text-3xl font-extrabold tabular-nums">{current}</span>
            <span className="font-semibold">ngày đúng giờ liên tiếp</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {started ? (
              <StreakNext dailyPoints={dailyPoints} next={next} />
            ) : (
              <>
                Đúng giờ thêm <b className="text-foreground tabular-nums">{startDays - current}</b> ngày để bắt đầu chuỗi 🔥
                {dailyPoints > 0 && <> · rồi +{formatPoints(dailyPoints)} điểm mỗi ngày</>}
              </>
            )}
          </p>
        </div>
        <div className="grid grid-cols-[auto_repeat(6,minmax(0,1fr))] items-center gap-x-1 gap-y-1.5 text-center text-xs">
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
        <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground" aria-hidden>
          <span className="flex items-center gap-1">
            <span className="text-xs leading-none">🔥</span> Đúng giờ
          </span>
          <span className="flex items-center gap-1">
            <span className="text-xs leading-none opacity-40">🔥</span> Giữ chuỗi
          </span>
          <span className="flex items-center gap-1">
            <span className="text-xs leading-none">❄️</span> Đóng băng{streak.freezeUsed === undefined ? "" : streak.freezeUsed ? " (đã dùng tháng này)" : " (còn 1 lần tháng này)"}
          </span>
          <span className="flex items-center gap-1">
            <Check className="size-3 text-success" /> Đã chấm
          </span>
          <span className="flex items-center gap-1">
            <span className="font-bold">–</span> Chưa chấm
          </span>
        </p>
      </CardContent>
    </Card>
  )
}

/** "+10 điểm mỗi ngày · Mốc 15: +150 (còn 3)" — v1 (không có điểm mỗi ngày) chỉ còn phần mốc */
function StreakNext({ dailyPoints, next }: Pick<StreakView, "dailyPoints" | "next">) {
  return (
    <>
      {dailyPoints > 0 && (
        <>
          <b className="text-foreground tabular-nums">+{formatPoints(dailyPoints)}</b> điểm mỗi ngày
        </>
      )}
      {dailyPoints > 0 && next && " · "}
      {next && (
        <>
          Mốc {next.level}: <b className="text-foreground tabular-nums">+{formatPoints(next.points)}</b> (còn {next.remaining})
        </>
      )}
    </>
  )
}

function WeekRow({ label, week, today }: { label: string; week: StreakView["strip"][number]; today: string }) {
  return (
    <>
      <span className="text-left text-muted-foreground">{label}</span>
      {week.map((c) => {
        // Giữ chuỗi khi chuỗi đang là 0 (VD ngày lễ trước ngày đúng giờ đầu tiên) → chấm tròn thay vì 🔥
        const flame = c.mark === "on" || (c.mark === "hold" && !!c.streak)
        return (
          <span
            key={c.date}
            title={`${c.date.slice(8, 10)}/${c.date.slice(5, 7)} — ${MARK_LABEL[c.mark]}${c.streak ? ` · chuỗi ${c.streak} ngày` : ""}`}
            className={cn(
              // PO 17/11 (lần 3): ô tròn nền trung tính, chỉ emoji 🔥 (không số, không nền cam — tránh chói mắt)
              "mx-auto flex size-8 items-center justify-center rounded-full border text-xs",
              (c.mark === "on" || c.mark === "hold") && "border-border bg-muted/50",
              c.mark === "freeze" && "border-info/30 bg-info/10",
              c.mark === "checked" && "border-success/30 bg-success/10 text-success",
              c.mark === "missed" && "border-dashed border-muted-foreground/40 text-muted-foreground",
              (c.mark === "future" || c.mark === "none") && "border-dashed border-border",
              c.mark === "off" && "border-transparent bg-muted text-muted-foreground",
              c.date === today && "ring-2 ring-primary/50",
            )}
          >
            {flame && (
              <span aria-hidden className={cn("text-sm leading-none", c.mark === "hold" && "opacity-40")}>
                🔥
              </span>
            )}
            {c.mark === "freeze" && <span aria-hidden className="text-sm leading-none">❄️</span>}
            {c.mark === "hold" && !flame && <span aria-hidden className="text-muted-foreground">●</span>}
            {c.mark === "checked" && <Check className="size-4" aria-hidden />}
            {(c.mark === "missed" || c.mark === "off") && <span aria-hidden>–</span>}
            <span className="sr-only">
              {MARK_LABEL[c.mark]}
              {c.streak ? `, chuỗi ${c.streak} ngày` : ""}
            </span>
          </span>
        )
      })}
    </>
  )
}
