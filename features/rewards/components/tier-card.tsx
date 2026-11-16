import { Lock, Trophy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { TIERS, type TierLevel } from "../engine/tier"
import { formatPoints, monthLabel, TIER_LABEL } from "../labels"
import type { TierView } from "../tier"
import { TierRulesSheet } from "./tier-rules-sheet"

const TIER_EMOJI: Record<TierLevel, string> = { DIAMOND: "💎", GOLD: "🥇", SILVER: "🥈" }
const LADDER: TierLevel[] = [...TIERS].reverse() // Bạc → Vàng → Kim cương

/**
 * FR-017 — hạng chuyên cần tạm tính + "còn thiếu để lên hạng" (SCR-006, AC-061, AC-062); hạng đã chốt tháng trước
 * (FR-018). PO 16/11: thẻ gọn — một câu mục tiêu, thanh tiến độ có mốc hạng kế tiếp, bậc thang 🥈 🥇 💎; quy cách xét hạng
 * nằm trong sheet (nút i). Màu `--reward`, giọng khích lệ (STYLE_DESIGN §9.2).
 */
export function TierCard({ view }: { view: TierView }) {
  const { preview: p, tiers, lastMonth } = view
  const s = p.stats
  const total = Math.max(1, p.projectedDays)
  const need = (t: TierLevel) => Math.ceil(tiers[t].minRate * p.projectedDays - 1e-9)
  const pctOf = (n: number) => Math.min(100, (n / total) * 100)
  const done = pctOf(s.onTimeDays)
  const possible = pctOf(s.onTimeDays + s.remainingDays) // đúng giờ mọi ngày còn lại thì tới đây
  const target = p.next?.tier ?? (p.tier !== "NONE" ? p.tier : null)
  const canRank = p.enoughDays && s.absences === 0
  const reachable = (t: TierLevel) =>
    canRank && s.onTimeDays + s.remainingDays >= need(t) && (tiers[t].maxCorrections === null || s.corrections <= tiers[t].maxCorrections!)
  const reachedIdx = p.tier === "NONE" ? -1 : LADDER.indexOf(p.tier)

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Trophy className="size-4 text-reward" aria-hidden /> Hạng chuyên cần {monthLabel(view.month)}
          </span>
          <span className="flex items-center gap-1">
            <Badge className="bg-reward/15 text-reward">Tạm tính</Badge>
            <TierRulesSheet tiers={tiers} minDays={p.minDays} />
          </span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <p className="text-2xl font-extrabold tracking-tight">{TIER_LABEL[p.tier]}</p>
          <p className="text-right text-sm text-muted-foreground tabular-nums">
            <b className="text-xl text-foreground">{s.onTimeDays}</b>/{p.projectedDays} ngày Đúng giờ
          </p>
        </div>

        {/* Thanh tiến độ: đã đúng giờ (đậm) · còn có thể đạt (nhạt) · mốc hạng mục tiêu */}
        <div className="flex flex-col gap-1.5">
          <div className="relative pt-6">
            {target && canRank && (
              <span
                className="absolute top-0 flex -translate-x-1/2 flex-col items-center text-base leading-none"
                style={{ left: `min(max(${pctOf(need(target))}%, 10px), calc(100% - 10px))` }}
                aria-hidden
              >
                {TIER_EMOJI[target]}
              </span>
            )}
            <div
              className="relative h-3 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Ngày Đúng giờ trên số ngày phải đi làm cả tháng"
              aria-valuemin={0}
              aria-valuemax={p.projectedDays}
              aria-valuenow={s.onTimeDays}
            >
              <div className="absolute inset-y-0 left-0 rounded-full bg-reward/20" style={{ width: `${possible}%` }} />
              <div className="bar-grow absolute inset-y-0 left-0 rounded-full bg-reward" style={{ width: `${Math.max(done, s.onTimeDays > 0 ? 3 : 0)}%` }} />
              {target && canRank && (
                <div className="absolute inset-y-0 w-0.5 bg-foreground/70" style={{ left: `calc(${pctOf(need(target))}% - 1px)` }} />
              )}
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>Đầu tháng</span>
            <span>Cuối tháng · còn {s.remainingDays} ngày</span>
          </div>
        </div>

        <TierHint view={view} />

        {/* Bậc thang hạng: đã đạt · có thể đạt · không còn với tới tháng này */}
        <ol className="grid grid-cols-3 gap-2">
          {LADDER.map((t, i) => {
            const reached = i <= reachedIdx
            const open = reachable(t)
            return (
              <li
                key={t}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center",
                  reached && "border-reward/40 bg-reward/10",
                  !reached && t === target && "border-reward ring-1 ring-reward/40",
                  !reached && !open && "opacity-50",
                )}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {TIER_EMOJI[t]}
                </span>
                <span className="text-xs font-medium">{TIER_LABEL[t].split(" ").slice(1).join(" ")}</span>
                <span className="flex items-center gap-0.5 text-xs font-bold text-reward tabular-nums">
                  {!reached && !open && <Lock className="size-3 text-muted-foreground" aria-label="Tháng này không còn đạt được" />}+
                  {formatPoints(tiers[t].points)}
                </span>
              </li>
            )
          })}
        </ol>

        {lastMonth && (
          <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
            {monthLabel(lastMonth.month)}: <b>{TIER_LABEL[lastMonth.tier]}</b>
            {lastMonth.points > 0 && <b className="text-reward tabular-nums"> · +{formatPoints(lastMonth.points)} điểm</b>}
            <span className="text-muted-foreground tabular-nums"> · {lastMonth.onTimeDays}/{lastMonth.requiredDays} ngày</span>
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function TierHint({ view }: { view: TierView }) {
  const { preview: p, tiers } = view
  if (!p.enoughDays) {
    return <p className="text-sm">Tháng này chưa đủ {p.minDays} ngày phải đi làm để xét hạng — hẹn bạn tháng sau!</p>
  }
  if (p.stats.absences > 0) {
    return <p className="text-sm">Có ngày vắng nên tháng này chưa xét hạng. Quên chấm thì tạo đơn bù công nhé.</p>
  }
  if (p.next && p.next.need > 0) {
    return (
      <p className="text-base">
        Còn <b className="text-reward tabular-nums">{p.next.need}</b> ngày Đúng giờ → <b>{TIER_LABEL[p.next.tier]}</b>{" "}
        <b className="text-reward tabular-nums">+{formatPoints(tiers[p.next.tier].points)}</b>
      </p>
    )
  }
  if (p.tier !== "NONE" && p.keepNeed !== null) {
    return (
      <p className="text-base">
        {p.keepNeed > 0 ? (
          <>
            Đúng giờ thêm <b className="text-reward tabular-nums">{p.keepNeed}</b> ngày để giữ{" "}
          </>
        ) : (
          "Giữ không vắng tới cuối tháng để nhận "
        )}
        <b>{TIER_LABEL[p.tier]}</b> <b className="text-reward tabular-nums">+{formatPoints(tiers[p.tier].points)}</b>
      </p>
    )
  }
  return <p className="text-sm">Tháng này khó lên hạng rồi — đúng giờ đều đặn để tháng sau bứt phá nhé!</p>
}
