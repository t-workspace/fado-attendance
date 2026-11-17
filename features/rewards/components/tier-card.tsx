import { Trophy } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { TIERS, type TierLevel } from "../engine/tier"
import { formatPoints, monthLabel, percentLabel, TIER_EMOJI, TIER_LABEL } from "../labels"
import type { TierView } from "../tier"
import { TierRulesSheet } from "./tier-rules-sheet"

/**
 * FR-017 — thẻ **Chuyên cần tháng** (SCR-006, AC-061, AC-062) + hạng đã chốt tháng trước (FR-018). PO 17/11 lần 8: người
 * dùng không cần biết 70 / 80 / 90% — chỉ cần **đã đạt hay chưa** và **cuối tháng được cộng bao nhiêu**. Thẻ gồm: hạng hiện
 * tại + % đúng giờ; **một thanh liền** có 3 mốc 🥈 🥇 💎 **cách đều** ngay trên thanh (mốc đã đạt sáng, chưa đạt xám);
 * **một câu** "+N điểm, cộng một lần khi chốt tháng". Ngưỡng % chỉ ở sheet quy cách (nút i).
 */
export function TierCard({ view }: { view: TierView }) {
  const { preview: p, lastMonth, tiers } = view
  const s = p.stats
  const rate = s.requiredDays > 0 ? s.onTimeDays / s.requiredDays : null

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Trophy className="size-4" aria-hidden /> Chuyên cần {monthLabel(view.month)}
          </span>
          <TierRulesSheet tiers={tiers} minDays={p.minDays} noAbsence={view.noAbsence} />
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xl font-extrabold tracking-tight whitespace-nowrap">{p.tier === "NONE" ? "Chưa có hạng" : TIER_LABEL[p.tier]}</p>
          <p className="text-right text-sm whitespace-nowrap text-muted-foreground">
            <b className="text-xl font-extrabold text-foreground tabular-nums">{rate === null ? "—" : percentLabel(rate)}</b> đúng giờ
          </p>
        </div>

        <TierTrack view={view} rate={rate} />

        <TierHint view={view} />

        {lastMonth && (
          <p className="border-t pt-3 text-sm text-muted-foreground">
            Đã chốt {monthLabel(lastMonth.month)}: <b className="text-foreground">{TIER_LABEL[lastMonth.tier]}</b>
            {lastMonth.points > 0 && <b className="text-reward tabular-nums"> · +{formatPoints(lastMonth.points)} điểm</b>}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

const LADDER: TierLevel[] = [...TIERS].reverse() // Bạc → Vàng → Kim cương

/**
 * Một thanh liền, 3 mốc cách đều tại 1/3 · 2/3 · cuối thanh (không đặt theo % thật — 70 / 80 / 90% sẽ dồn cục bên phải).
 * Đoạn thứ i của thanh đi từ ngưỡng bậc dưới tới ngưỡng bậc i, nên thanh vẫn chạy liên tục theo % đúng giờ.
 */
function TierTrack({ view, rate }: { view: TierView; rate: number | null }) {
  const { preview: p, tiers } = view
  const heldIdx = p.tier === "NONE" ? -1 : LADDER.indexOf(p.tier)
  const seg = 1 / LADDER.length
  const fill = LADDER.reduce((sum, t, i) => {
    if (i <= heldIdx) return sum + seg
    if (rate === null) return sum
    const lo = i === 0 ? 0 : tiers[LADDER[i - 1]!].minRate
    return sum + seg * Math.min(1, Math.max(0, (rate - lo) / (tiers[t].minRate - lo)))
  }, 0)

  return (
    // Lề phải = nửa mốc để mốc cuối nằm gọn trong thẻ
    <div className="flex flex-col gap-1.5 pr-4">
      <div
        className="relative flex h-8 items-center"
        role="progressbar"
        aria-label={`Chuyên cần ${monthLabel(view.month)}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((rate ?? 0) * 100)}
        aria-valuetext={`${p.tier === "NONE" ? "Chưa có hạng" : TIER_LABEL[p.tier]}, ${rate === null ? "chưa có ngày nào" : `${percentLabel(rate)} đúng giờ`}`}
      >
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="bar-grow h-full rounded-full bg-reward" style={{ width: `${fill * 100}%` }} />
        </div>
        {LADDER.map((t, i) => {
          const reached = i <= heldIdx
          return (
            <span
              key={t}
              className={cn(
                "absolute top-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-card text-base leading-none",
                reached ? "border-reward" : "border-muted",
                i === heldIdx && "size-9 text-lg shadow-sm",
              )}
              style={{ left: `${(i + 1) * seg * 100}%` }}
              aria-hidden
            >
              <span className={cn(!reached && "opacity-40 grayscale")}>{TIER_EMOJI[t]}</span>
            </span>
          )
        })}
      </div>
      <div className="relative h-4 text-[11px] leading-4" aria-hidden>
        {LADDER.map((t, i) => (
          <span
            key={t}
            className={cn(
              "absolute whitespace-nowrap",
              i === LADDER.length - 1 ? "-right-4" : "-translate-x-1/2", // nhãn cuối căn theo mép phải của mốc
              i <= heldIdx ? "font-semibold text-foreground" : "text-muted-foreground",
            )}
            style={i === LADDER.length - 1 ? undefined : { left: `${(i + 1) * seg * 100}%` }}
          >
            {TIER_LABEL[t].split(" ").slice(1).join(" ")}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Một câu: lên hạng được thì nói cách lên; đang giữ hạng thì nói điểm cộng một lần khi chốt tháng. */
function TierHint({ view }: { view: TierView }) {
  const { preview: p, tiers } = view
  const remaining = p.stats.remainingDays
  const pts = (t: TierLevel) => <b className="text-reward tabular-nums">+{formatPoints(tiers[t].points)} điểm</b>
  const say = (children: React.ReactNode) => <p className="text-sm text-muted-foreground">{children}</p>

  if (!p.enoughDays) return say(<>Tháng này chưa đủ {p.minDays} ngày phải đi làm để xét hạng — hẹn bạn tháng sau!</>)
  if (view.noAbsence && p.stats.absences > 0) return say(<>Có ngày vắng nên tháng này chưa xét hạng. Quên chấm thì tạo đơn bù công nhé.</>)
  if (p.next && p.next.need > 0) {
    return say(
      <>
        Đúng giờ thêm <b className="text-foreground tabular-nums">{p.next.need}</b> ngày → {TIER_EMOJI[p.next.tier]} {pts(p.next.tier)} cuối tháng
      </>,
    )
  }
  if (p.tier !== "NONE" && p.keepNeed !== null) {
    const noSlack = remaining > 0 && remaining - p.keepNeed <= 0
    return say(
      <>
        Giữ tới cuối tháng → {pts(p.tier)}, cộng một lần khi chốt{noSlack && <> · đừng lỡ ngày nào nhé</>}
      </>,
    )
  }
  return say(<>Tháng này khó lên hạng rồi — đúng giờ đều đặn để tháng sau bứt phá nhé!</>)
}
