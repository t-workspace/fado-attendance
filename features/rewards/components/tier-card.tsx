import { Trophy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { TIERS } from "../engine/tier"
import { formatPoints, monthLabel, TIER_LABEL } from "../labels"
import type { TierView } from "../tier"

const pct = (n: number, d: number) => (d > 0 ? `${Math.floor((n / d) * 1000) / 10}`.replace(".", ",") + "%" : "—")

/**
 * FR-017 — hạng chuyên cần tạm tính + "còn thiếu để lên hạng" (SCR-006, AC-061, AC-062); hạng đã chốt tháng trước
 * (FR-018). Màu `--reward`, giọng khích lệ (STYLE_DESIGN §9).
 */
export function TierCard({ view }: { view: TierView }) {
  const { preview: p, tiers, lastMonth } = view
  const s = p.stats
  const progress = p.projectedDays > 0 ? Math.min(100, (s.onTimeDays / p.projectedDays) * 100) : 0

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Trophy className="size-4 text-reward" aria-hidden /> Hạng chuyên cần {monthLabel(view.month)}
          </span>
          <Badge className="bg-reward/15 text-reward">Tạm tính</Badge>
        </div>

        <div>
          <p className="text-2xl font-extrabold tracking-tight">
            {TIER_LABEL[p.tier]}
            {p.tier !== "NONE" && <span className="ml-1.5 text-base font-semibold text-muted-foreground">(tạm tính)</span>}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {s.onTimeDays}/{s.requiredDays} ngày Đúng giờ ({pct(s.onTimeDays, s.requiredDays)}) · còn {s.remainingDays} ngày làm việc
          </p>
        </div>

        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Ngày Đúng giờ trên số ngày phải đi làm cả tháng"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div className="h-full rounded-full bg-reward" style={{ width: `${progress}%` }} />
        </div>

        <TierHint view={view} />

        <p className="text-xs text-muted-foreground">
          {TIERS.map((t) => `${TIER_LABEL[t]} +${formatPoints(tiers[t].points)}`).join(" · ")}. Kim cương 100%, Vàng ≥ 95% (≤ 1 bù
          công), Bạc ≥ 85%; đều cần không vắng và ≥ {p.minDays} ngày phải đi làm. Điểm cộng khi chốt tháng.
        </p>

        {lastMonth && (
          <p className="rounded-xl border p-3 text-sm">
            Đã chốt {monthLabel(lastMonth.month)}: <b>{TIER_LABEL[lastMonth.tier]}</b>
            <span className="text-muted-foreground tabular-nums">
              {" "}
              · {lastMonth.onTimeDays}/{lastMonth.requiredDays} ngày Đúng giờ
            </span>
            {lastMonth.points > 0 && <b className="text-reward tabular-nums"> · +{formatPoints(lastMonth.points)} điểm</b>}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function TierHint({ view }: { view: TierView }) {
  const { preview: p, tiers } = view
  if (!p.enoughDays) {
    return (
      <p className="text-sm">
        Tháng này có {p.projectedDays} ngày phải đi làm — cần ít nhất {p.minDays} ngày mới xét hạng. Hẹn bạn tháng sau nhé!
      </p>
    )
  }
  if (p.stats.absences > 0) {
    return <p className="text-sm">Tháng này đã có ngày vắng (V) nên chưa xét hạng. Nếu bạn quên chấm, hãy tạo đơn bù công.</p>
  }
  if (p.next && p.next.need > 0) {
    return (
      <p className="text-sm">
        Còn <b className="tabular-nums">{p.next.need}</b> ngày Đúng giờ nữa để đạt <b>{TIER_LABEL[p.next.tier]}</b>{" "}
        <b className="text-reward tabular-nums">+{formatPoints(tiers[p.next.tier].points)} điểm</b>
      </p>
    )
  }
  if (p.tier !== "NONE" && p.keepNeed !== null) {
    return (
      <p className="text-sm">
        {p.keepNeed > 0 ? `Đúng giờ thêm ${p.keepNeed} ngày để giữ ` : "Giữ không vắng tới cuối tháng để nhận "}
        <b>{TIER_LABEL[p.tier]}</b> <b className="text-reward tabular-nums">+{formatPoints(tiers[p.tier].points)} điểm</b>
      </p>
    )
  }
  return <p className="text-sm">Tháng này khó lên hạng rồi — đúng giờ đều đặn để tháng sau bứt phá nhé!</p>
}
