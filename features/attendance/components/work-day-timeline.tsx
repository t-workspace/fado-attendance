import { cn } from "@/lib/utils"
import { formatHm, type WorkRules } from "../engine/work-minutes"

/**
 * M12 — dải giờ một ngày công (SCR-005 Quy tắc, SCR-023 xem trước): khung chấm, vào đúng giờ / đi muộn / vào quá muộn,
 * nghỉ trưa, giờ về, ở lại thêm. Màu luôn đi kèm chữ (STYLE_DESIGN §3.1) — chú giải bên dưới là nguồn đọc chính.
 */
type Segment = { from: number; to: number; tone: string; label: string; detail: string }

export function segmentsOf(r: WorkRules): Segment[] {
  return [
    { from: r.checkOpen, to: r.workStart, tone: "bg-success", label: "Đúng giờ", detail: "Cộng chuỗi 🔥" },
    { from: r.workStart, to: r.lateLimit, tone: "bg-warning", label: "Đi muộn", detail: "Đủ 8 tiếng vẫn 1 công" },
    { from: r.lateLimit, to: r.lunchStart, tone: "bg-destructive", label: "Vào quá muộn", detail: "Tối đa ½ công" },
    { from: r.lunchStart, to: r.lunchEnd, tone: "bg-muted-foreground/40", label: "Nghỉ trưa", detail: "Không tính giờ" },
    { from: r.lunchEnd, to: r.workEnd, tone: "bg-primary/60", label: "Buổi chiều", detail: `Về từ ${formatHm(r.workEnd)}` },
    { from: r.workEnd, to: r.checkClose, tone: "bg-info/60", label: "Ở lại thêm", detail: `Tính tới ${formatHm(r.checkClose)}` },
  ].filter((s) => s.to > s.from)
}

/** Mốc giờ dưới dải: bỏ mốc quá sát mốc trước (< 12% chiều dài) để chữ không đè nhau — chú giải vẫn đủ giờ. */
function ticksOf(r: WorkRules, span: number) {
  const all = [r.checkOpen, r.workStart, r.lunchStart, r.workEnd, r.checkClose]
  const kept: number[] = []
  for (const t of all) {
    const last = kept.at(-1)
    if (last !== undefined && (t - last) / span < 0.12) {
      if (t === r.checkClose) kept[kept.length - 1] = t // luôn giữ mốc cuối
      continue
    }
    kept.push(t)
  }
  return kept
}

export function WorkDayTimeline({ rules, className }: { rules: WorkRules; className?: string }) {
  const start = rules.checkOpen
  const span = Math.max(1, rules.checkClose - start)
  const pct = (m: number) => `${((m - start) / span) * 100}%`
  const segments = segmentsOf(rules)
  const ticks = ticksOf(rules, span)

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div>
        <div
          className="relative flex h-3 w-full overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={`Khung chấm ${formatHm(rules.checkOpen)}–${formatHm(rules.checkClose)}, giờ làm ${formatHm(rules.workStart)}–${formatHm(rules.workEnd)}`}
        >
          {segments.map((s) => (
            <div key={s.label} className={cn("h-full border-r-2 border-card last:border-r-0", s.tone)} style={{ width: `${((s.to - s.from) / span) * 100}%` }} />
          ))}
        </div>
        <div className="relative mt-1.5 h-4 text-[11px] text-muted-foreground tabular-nums">
          {ticks.map((t, i) => (
            <span
              key={`${t}-${i}`}
              className={cn("absolute -translate-x-1/2", i === 0 && "translate-x-0", i === ticks.length - 1 && "-translate-x-full")}
              style={{ left: pct(t) }}
            >
              {formatHm(t)}
            </span>
          ))}
        </div>
      </div>
      <ul className="flex flex-col gap-2.5 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="grid grid-cols-[auto_6.5rem_1fr] items-baseline gap-x-2.5">
            <span aria-hidden className={cn("size-2.5 translate-y-[-1px] rounded-full", s.tone)} />
            <span className="text-muted-foreground tabular-nums">
              {formatHm(s.from)}–{formatHm(s.to)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{s.label}</span>
              <span className="text-xs text-muted-foreground">{s.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
