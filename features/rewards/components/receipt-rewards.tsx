"use client"

import { useEffect, useMemo, useState } from "react"
import { Flame, Gift, Timer } from "lucide-react"
import type { DayRewards } from "../daily"
import { BOX_TIER, formatPoints, MSG_BOX_MONTH_CAP, MSG_TOTAL_CAP } from "../labels"
import type { StreakView } from "../streak"

/** Pháo giấy ≤ 1,2 giây cho Jackpot / mốc chuỗi (STYLE_DESIGN §6); ẩn khi prefers-reduced-motion. */
function Confetti() {
  const [show, setShow] = useState(true)
  const bits = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * Math.PI * 2
        const dist = 90 + (i % 4) * 25
        return { i, dx: `${Math.round(Math.cos(angle) * dist)}px`, dy: `${Math.round(Math.sin(angle) * dist)}px`, ch: ["🎉", "✨", "🔥", "⭐"][i % 4] }
      }),
    [],
  )
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 1200)
    return () => clearTimeout(t)
  }, [])
  if (!show) return null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
      {bits.map((b) => (
        <span key={b.i} className="reward-burst absolute text-xl" style={{ "--dx": b.dx, "--dy": b.dy } as React.CSSProperties}>
          {b.ch}
        </span>
      ))}
    </div>
  )
}

/** SCR-003 — mở hộp lúc chấm vào: hộp rung nhẹ → chạm để mở → số điểm lớn + nhãn hộp + "Treo" (FR-014). */
function BoxOpen({ box }: { box: NonNullable<DayRewards["box"]> }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex flex-col items-center gap-1 rounded-2xl border border-reward/40 bg-reward/10 px-6 py-3 text-reward shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Gift className="reward-wiggle size-12" aria-hidden />
        <span className="text-sm font-semibold">Chạm để mở hộp điểm</span>
      </button>
    )
  }
  return (
    <div className="relative flex flex-col items-center gap-1" aria-live="polite">
      {box.tier === "JACKPOT" && <Confetti />}
      <span className="text-sm font-medium text-muted-foreground">Hộp {BOX_TIER[box.tier]}</span>
      <span className="reward-pop text-5xl leading-none font-extrabold text-reward tabular-nums">+{formatPoints(box.points)}</span>
      <span className="text-sm text-muted-foreground">Treo — sẽ cộng khi bạn đủ công hôm nay</span>
      {box.monthCapped && <span className="text-sm font-medium">{MSG_BOX_MONTH_CAP}</span>}
    </div>
  )
}

/**
 * SCR-003 — phần thưởng trên biên nhận (FR-014 → FR-016). Chấm vào: hộp + 🔥. Chấm ra: điểm treo đã cộng / bay mất,
 * ⏱ dư công, mốc chuỗi (chúc mừng). Giọng an ủi khi mất điểm treo / đứt chuỗi, không màu đỏ (STYLE_DESIGN §6, §9).
 */
export function ReceiptRewards({
  kind,
  workday,
  workMinutes,
  rewards,
  streak,
}: {
  kind: "IN" | "OUT"
  workday: boolean
  workMinutes?: number
  rewards: DayRewards
  streak: Pick<StreakView, "current" | "next" | "brokeToday">
}) {
  const { box, overtime, milestones } = rewards
  const missing = workMinutes !== undefined ? Math.max(0, 480 - workMinutes) : 0

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {kind === "IN" && box && <BoxOpen box={box} />}

      {kind === "OUT" && box?.status === "CREDITED" && box.credited > 0 && (
        <p className="flex items-center gap-1.5 font-semibold text-reward">
          <Gift className="size-5" aria-hidden /> +{formatPoints(box.credited)} điểm hộp đã vào ví
        </p>
      )}
      {kind === "OUT" && box?.status === "CANCELLED" && (
        <div className="text-sm">
          <p className="font-medium">Còn thiếu {missing} phút — điểm treo đã bay mất 😢</p>
          <p className="text-muted-foreground">Không sao, mai mở hộp mới nhé!</p>
        </div>
      )}
      {kind === "OUT" && box?.status === "PENDING" && <p className="text-sm text-muted-foreground">Điểm treo đang chờ HR kiểm tra ngày công.</p>}

      {kind === "OUT" && overtime && overtime.points > 0 && (
        <p className="flex items-center gap-1.5 font-semibold text-reward">
          <Timer className="size-5" aria-hidden /> +{formatPoints(overtime.points)} điểm dư công
        </p>
      )}

      {kind === "OUT" &&
        milestones.map((m) => (
          <div key={m.level} className="relative flex flex-col items-center gap-0.5 rounded-2xl border border-reward/40 bg-reward/10 px-5 py-3">
            <Confetti />
            <span className="text-lg font-bold text-reward">🔥 Mốc {m.level} ngày đúng giờ!</span>
            <span className="text-2xl font-extrabold text-reward tabular-nums">+{formatPoints(m.amount)} điểm</span>
          </div>
        ))}

      {(box?.totalCapped || overtime?.capped || milestones.some((m) => m.capped)) && (
        <p className="text-sm text-muted-foreground">{MSG_TOTAL_CAP} — phần vượt không được cộng.</p>
      )}

      {workday && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-reward">
          <Flame className="size-4" aria-hidden /> {streak.current} ngày đúng giờ
          {streak.next && streak.current > 0 && (
            <span className="font-normal text-muted-foreground">
              · còn {streak.next.remaining} ngày tới mốc {streak.next.level}
            </span>
          )}
        </p>
      )}
      {kind === "OUT" && streak.brokeToday && <p className="text-sm text-muted-foreground">Không sao, mai bắt đầu chuỗi mới nhé!</p>}
    </div>
  )
}
