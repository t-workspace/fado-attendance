"use client"

import { useEffect, useMemo, useState } from "react"
import { Flame, Timer } from "lucide-react"
import type { DayRewards } from "../daily"
import { formatPoints, MSG_TOTAL_CAP } from "../labels"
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

/**
 * SCR-003 — phần thưởng trên biên nhận (FR-015, FR-016). Chấm vào có hộp → popup `GiftBoxOverlay` thay biên nhận; biên
 * nhận còn lại: 🔥, chấm ra ⏱ dư công, mốc chuỗi (chúc mừng). Giọng an ủi khi đứt chuỗi, không màu đỏ (STYLE_DESIGN §6, §9).
 */
export function ReceiptRewards({
  kind,
  workday,
  rewards,
  streak,
}: {
  kind: "IN" | "OUT"
  workday: boolean
  rewards: DayRewards
  streak: Pick<StreakView, "current" | "started" | "startDays" | "next" | "brokeToday"> & Partial<Pick<StreakView, "frozeToday">>
}) {
  const { box, overtime, milestones } = rewards

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {/* Điểm hộp đã cộng lúc chấm vào (BR-011, PO đổi 13/11) — biên nhận chấm ra không nhắc lại */}

      {kind === "OUT" && overtime && overtime.points > 0 && (
        <p className="flex items-center gap-1.5 font-semibold text-reward">
          <Timer className="size-5" aria-hidden /> +{formatPoints(overtime.points)} điểm dư công
        </p>
      )}

      {/* PO 17/11 (v2): mỗi ngày của chuỗi đã bắt đầu có điểm — dòng gọn; ngày trùng mốc 5 / 10 / 15 / 20 mới chúc mừng to */}
      {kind === "OUT" &&
        milestones.map((m) =>
          m.bonus ? (
            <div key={m.level} className="relative flex flex-col items-center gap-0.5 rounded-2xl border border-reward/40 bg-reward/10 px-5 py-3">
              <Confetti />
              <span className="text-lg font-bold text-reward">🔥 Mốc {m.level} ngày đúng giờ!</span>
              <span className="text-2xl font-extrabold text-reward tabular-nums">+{formatPoints(m.amount)} điểm</span>
            </div>
          ) : (
            <p key={m.level} className="flex items-center gap-1.5 font-semibold text-reward">
              <Flame className="size-5" aria-hidden /> +{formatPoints(m.amount)} điểm chuỗi
            </p>
          ),
        )}

      {(box?.totalCapped || overtime?.capped || milestones.some((m) => m.capped)) && (
        <p className="text-sm text-muted-foreground">{MSG_TOTAL_CAP} — phần vượt không được cộng.</p>
      )}

      {/* Chuỗi 0 ngày không hiện — chỉ thêm chữ, không thêm thông tin */}
      {workday && streak.current > 0 && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-reward">
          <Flame className="size-4" aria-hidden /> {streak.current} ngày đúng giờ liên tiếp
          {!streak.started ? (
            <span className="font-normal text-muted-foreground">· thêm {streak.startDays - streak.current} ngày để bắt đầu chuỗi</span>
          ) : (
            streak.next && <span className="font-normal text-muted-foreground">· còn {streak.next.remaining} ngày tới mốc {streak.next.level}</span>
          )}
        </p>
      )}
      {kind === "OUT" && streak.brokeToday && <p className="text-sm text-muted-foreground">Không sao, mai bắt đầu chuỗi mới nhé!</p>}
      {kind === "OUT" && streak.frozeToday && (
        <p className="text-sm text-muted-foreground">❄️ Chuỗi được đóng băng hôm nay — vẫn giữ {streak.current} ngày (1 lần mỗi tháng).</p>
      )}
    </div>
  )
}
