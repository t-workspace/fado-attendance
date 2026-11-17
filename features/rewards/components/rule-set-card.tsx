import { Badge } from "@/components/ui/badge"
import { formatYmd } from "@/features/attendance/engine/workday"
import { cycleTotal, expectedBoxPoints, HARD_LIMITS } from "../engine/rules"
import { BOX_TIER, formatPoints } from "../labels"
import type { RuleSet } from "../rules"

const pct = (w: number) => `${String(w / 100).replace(".", ",")}%`

/** SCR-019 — quy tắc điểm đang hiệu lực, chỉ đọc (FR-020; sửa trên màn hình là FR-043, sau hạn). */
export function RuleSetSummary({ current, upcoming }: { current: RuleSet | null; upcoming: RuleSet[] }) {
  if (!current) return <p className="text-sm text-destructive">Chưa có quy tắc điểm — hộp điểm, dư công, chuỗi chưa chạy.</p>
  const c = current.config
  const rows: [string, string][] = [
    ["Hộp điểm", c.boxTiers.map((t) => `${BOX_TIER[t.tier]} ${t.min === t.max ? t.min : `${t.min}–${t.max}`} (${pct(t.weight)})`).join(" · ")],
    ["Kỳ vọng mỗi ngày đúng giờ", `${String(Math.round(expectedBoxPoints(c) * 100) / 100).replace(".", ",")} điểm (giới hạn ≤ ${HARD_LIMITS.expectedBoxPerDay})`],
    ["Trần điểm hộp / tháng", `${c.monthlyBoxCap} · Jackpot ≤ ${c.jackpot.perUser} lần/người, ≤ ${c.jackpot.perCompany} lần/công ty mỗi tháng`],
    ["Dư công", `${c.overtimeBrackets.map((b) => `≥ ${b.minMinutes} phút: ${b.points}`).join(" · ")} · trần ${c.overtimeDailyCap}/ngày, ${c.overtimeMonthlyCap}/tháng`],
    ["Chuỗi 🔥", `${c.streakDailyPoints > 0 ? `từ ngày ${c.streakStartDays}: ${c.streakDailyPoints}/ngày · ` : ""}mốc ${c.streakMilestones.map((m) => `${m.days} ngày: ${m.points}`).join(" · ")} · lặp mỗi ${c.streakCycle} ngày (${cycleTotal(c)}/chu kỳ)`],
    ["Chuyên cần tháng", `${(["DIAMOND", "GOLD", "SILVER"] as const).map((t) => `${{ DIAMOND: "💎", GOLD: "🥇", SILVER: "🥈" }[t]} ≥ ${Math.round(c.tiers[t].minRate * 100)}%: ${c.tiers[t].points}`).join(" · ")} · cần ≥ ${c.tierMinDays} ngày phải đi làm${c.tierNoAbsence ? ", không vắng" : ""}`],
    ["Trần tổng mọi nguồn", `${formatPoints(c.totalMonthlyCap)} điểm/người/tháng · 1 điểm ≈ ${formatPoints(c.pointValueVnd)} đ`],
  ]
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="success">Phiên bản {current.version}</Badge>
        <span className="text-muted-foreground">hiệu lực từ {formatYmd(current.effectiveFrom)}</span>
        {upcoming.map((u) => (
          <Badge key={u.id} variant="info">
            Phiên bản {u.version} từ {formatYmd(u.effectiveFrom, false)}
          </Badge>
        ))}
      </div>
      <dl className="grid gap-x-4 gap-y-2 text-sm md:grid-cols-[14rem_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
