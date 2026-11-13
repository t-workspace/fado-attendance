"use client"

import { useSyncExternalStore } from "react"
import { Share } from "lucide-react"

const noop = () => () => {}

/** iPhone / iPad (kể cả iPad báo là Mac) đang mở trong Safari, chưa chạy từ biểu tượng trên màn hình chính. */
function iosBrowserTab(): boolean {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const standalone = (navigator as { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches
  return ios && !standalone
}

/**
 * SCR-004 — FR-021, T-13: trên iPhone phải cài app lên màn hình chính trước khi đăng ký. Safari có thể xoá dữ liệu của
 * trang web không mở trong 7 ngày → mất khóa thiết bị → phải đăng ký lại; app đã cài thì không bị xoá.
 */
export function IosInstallHint() {
  const show = useSyncExternalStore(noop, iosBrowserTab, () => false)
  if (!show) return null
  return (
    <div role="note" className="flex flex-col gap-1.5 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
      <p className="font-semibold">iPhone: thêm app vào màn hình chính trước khi đăng ký</p>
      <p>
        Bấm <Share className="inline size-4 align-text-bottom" aria-label="Chia sẻ" /> → <b>Thêm vào MH chính</b>, rồi mở app từ
        biểu tượng mới và đăng ký ở đó. Nếu chỉ dùng trong Safari, máy có thể tự xoá khóa thiết bị sau 7 ngày không mở và bạn
        phải đăng ký lại.
      </p>
    </div>
  )
}
