import { Trophy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { TIERS, type TierLevel } from "../engine/tier"
import { formatPoints, monthLabel, percentLabel, TIER_EMOJI, TIER_LABEL } from "../labels"
import type { TierView } from "../tier"
import { TierRulesSheet } from "./tier-rules-sheet"

/**
 * FR-017 — thẻ **Chuyên cần tháng** (SCR-006, AC-061, AC-062) + hạng đã chốt tháng trước (FR-018). PO 17/11 (quy tắc v2 — chỉ
 * xét % đúng giờ, 💎 ≥ 90% · 🥇 ≥ 80% · 🥈 ≥ 70%): thẻ nói bằng **phần trăm** cho khác hẳn thẻ Chuỗi 🔥 (đếm ngày):
 * hạng tạm tính + "% đúng giờ" lớn; **một thanh** có vạch 🥈 🥇 💎 đúng tại ngưỡng; **một câu** việc cần làm / điểm khi chốt.
 * Quy cách chi tiết ở sheet (nút i). Màu `--reward` chỉ ở thanh và số điểm.
 */
export function TierCard({ view }: { view: TierView }) {
  const { preview: p, lastMonth, tiers } = view
  const s = p.stats
  const rate = s.requiredDays > 0 ? s.onTimeDays / s.requiredDays : null

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Trophy className="size-4" aria-hidden /> Chuyên cần {monthLabel(view.month)}
          </span>
          <span className="flex items-center gap-1">
            <Badge variant="outline">Tạm tính</Badge>
            <TierRulesSheet tiers={tiers} minDays={p.minDays} noAbsence={view.noAbsence} />
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xl font-extrabold tracking-tight whitespace-nowrap">{TIER_LABEL[p.tier]}</p>
          <p className="text-right text-sm whitespace-nowrap text-muted-foreground">
            <b className="text-2xl font-extrabold text-foreground tabular-nums">{rate === null ? "—" : percentLabel(rate)}</b> đúng giờ
          </p>
        </div>

        {/* Một thanh: % đúng giờ tới nay; vạch + huy hiệu tại ngưỡng từng hạng */}
        <div className="flex flex-col gap-1">
          <div
            className="relative h-2 rounded-full bg-muted"
            role="progressbar"
            aria-label={`Tỉ lệ đúng giờ ${monthLabel(view.month)}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round((rate ?? 0) * 100)}
            aria-valuetext={`${rate === null ? "chưa có" : percentLabel(rate)} — ${TIERS.map((t) => `${TIER_LABEL[t]} ${percentLabel(tiers[t].minRate)}`).join(", ")}`}
          >
            <div className="bar-grow h-full rounded-full bg-reward" style={{ width: `${(rate ?? 0) * 100}%` }} />
            {TIERS.map((t) => (
              <span
                key={t}
                className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground/50"
                style={{ left: `${tiers[t].minRate * 100}%` }}
                aria-hidden
              />
            ))}
          </div>
          <div className="relative h-4 text-xs leading-none" aria-hidden>
            {TIERS.map((t) => (
              <span key={t} className="absolute top-0 -translate-x-1/2" style={{ left: `${tiers[t].minRate * 100}%` }}>
                {TIER_EMOJI[t]}
              </span>
            ))}
          </div>
        </div>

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

/** Một câu: lên hạng được thì nói cách lên; đang giữ hạng thì nói điểm khi chốt + còn được lỡ bao nhiêu ngày. */
function TierHint({ view }: { view: TierView }) {
  const { preview: p, tiers } = view
  const remaining = p.stats.remainingDays
  const reward = (t: TierLevel) => (
    <span className="whitespace-nowrap">
      <b className="text-foreground">{TIER_LABEL[t]}</b> <b className="text-reward tabular-nums">+{formatPoints(tiers[t].points)}</b>
    </span>
  )
  const say = (children: React.ReactNode) => <p className="text-sm text-muted-foreground">{children}</p>

  if (!p.enoughDays) return say(<>Tháng này chưa đủ {p.minDays} ngày phải đi làm để xét hạng — hẹn bạn tháng sau!</>)
  if (view.noAbsence && p.stats.absences > 0) return say(<>Có ngày vắng nên tháng này chưa xét hạng. Quên chấm thì tạo đơn bù công nhé.</>)
  if (p.next && p.next.need > 0) {
    return say(
      <>
        Đúng giờ thêm <b className="text-foreground tabular-nums">{p.next.need}</b>
        {p.next.need < remaining && <> trong {remaining}</>} ngày còn lại → {reward(p.next.tier)}
      </>,
    )
  }
  if (p.tier !== "NONE" && p.keepNeed !== null) {
    const slack = remaining - p.keepNeed
    return say(
      <>
        Giữ tới cuối tháng → {reward(p.tier)} khi chốt
        {remaining > 0 && (slack > 0 ? <> · được lỡ tối đa <b className="text-foreground tabular-nums">{slack}</b> ngày</> : <> · cần đúng giờ cả {remaining} ngày còn lại</>)}
      </>,
    )
  }
  return say(<>Tháng này khó lên hạng rồi — đúng giờ đều đặn để tháng sau bứt phá nhé!</>)
}
