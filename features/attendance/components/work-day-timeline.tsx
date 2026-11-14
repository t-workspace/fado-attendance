import { cn } from "@/lib/utils"
import { formatHm, type WorkRules } from "../engine/work-minutes"

/**
 * M12 — dải giờ một ngày công (SCR-005 tab Quy tắc, SCR-023 xem trước): khung chấm, vào đúng giờ / đi muộn / vào quá muộn,
 * nghỉ trưa, giờ về, ở lại thêm. Màu luôn đi kèm chữ (STYLE_DESIGN §3.1) — chú giải bên dưới là nguồn đọc chính.
 */
type Segment = { from: number; to: number; tone: string; label: string; detail: string }

export function segmentsOf(r: WorkRules): Segment[] {
  return [
    { from: r.checkOpen, to: r.workStart, tone: "bg-success", label: "Vào đúng giờ", detail: "Đúng giờ — cộng chuỗi 🔥" },
    { from: r.workStart, to: r.lateLimit, tone: "bg-warning", label: "Đi muộn", detail: "Vẫn được 1 công nếu làm đủ 8 tiếng" },
    { from: r.lateLimit, to: r.lunchStart, tone: "bg-destructive", label: "Vào quá muộn", detail: "Mất buổi sáng — tối đa ½ công" },
    { from: r.lunchStart, to: r.lunchEnd, tone: "bg-muted-foreground/40", label: "Nghỉ trưa", detail: "Không tính giờ làm" },
    { from: r.lunchEnd, to: r.workEnd, tone: "bg-primary/60", label: "Làm buổi chiều", detail: `Về từ ${formatHm(r.workEnd)} nếu vào đúng giờ` },
    { from: r.workEnd, to: r.checkClose, tone: "bg-info/60", label: "Ở lại thêm", detail: `Tính giờ làm tới ${formatHm(r.checkClose)}` },
  ].filter((s) => s.to > s.from)
}

export function WorkDayTimeline({ rules, className }: { rules: WorkRules; className?: string }) {
  const start = rules.checkOpen
  const span = Math.max(1, rules.checkClose - start)
  const pct = (m: number) => `${((m - start) / span) * 100}%`
  const segments = segmentsOf(rules)
  const ticks = [rules.checkOpen, rules.workStart, rules.lunchStart, rules.workEnd, rules.checkClose]

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div>
        <div className="relative flex h-4 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Khung chấm ${formatHm(rules.checkOpen)}–${formatHm(rules.checkClose)}, giờ làm ${formatHm(rules.workStart)}–${formatHm(rules.workEnd)}`}>
          {segments.map((s) => (
            <div key={s.label} className={cn("h-full border-r border-background last:border-r-0", s.tone)} style={{ width: `${((s.to - s.from) / span) * 100}%` }} />
          ))}
        </div>
        <div className="relative mt-1 h-4 text-[11px] text-muted-foreground tabular-nums">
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
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {segments.map((s) => (
          <li key={s.label} className="flex items-start gap-2">
            <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", s.tone)} />
            <span>
              <span className="font-medium tabular-nums">
                {formatHm(s.from)}–{formatHm(s.to)}
              </span>{" "}
              {s.label} <span className="text-muted-foreground">· {s.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
