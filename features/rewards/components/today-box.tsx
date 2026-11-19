"use client"

import { useState, useSyncExternalStore } from "react"
import { Gift } from "lucide-react"
import { isBoxOpened, subscribeBoxOpened } from "../box-seen"
import type { DayRewards } from "../daily"
import { GiftBoxOverlay } from "./gift-box-overlay"

/**
 * SCR-002 / SCR-006 — hộp hôm nay chưa mở trên máy này (đóng popup bằng x) → nút "Mở hộp quà hôm nay" mở lại popup.
 * Đã mở thì không hiện gì (PO 13/11: bỏ dòng "Hộp …: +n · Treo …"; điểm xem ở ví). Lúc render ở server chưa biết đã mở
 * hay chưa → không hiện, tránh nháy.
 */
export function TodayBox({ box, boxKey }: { box: NonNullable<DayRewards["box"]>; boxKey: string }) {
  const opened = useSyncExternalStore(subscribeBoxOpened, () => isBoxOpened(boxKey), () => null)
  const [overlay, setOverlay] = useState(false)

  return (
    <>
      {opened === false && !box.opened && box.status !== "CANCELLED" && (
        <button
          type="button"
          onClick={() => setOverlay(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-reward/40 bg-reward/10 px-3 py-2.5 text-sm font-semibold text-reward outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Gift className="reward-wiggle size-5" aria-hidden /> Mở hộp quà hôm nay
        </button>
      )}
      {/* Popup giữ nguyên khi hộp vừa được đánh dấu "đã mở" (giữa hiệu ứng) — chỉ gỡ khi người dùng đóng */}
      {overlay && <GiftBoxOverlay box={box} boxKey={boxKey} open onClose={() => setOverlay(false)} />}
    </>
  )
}
