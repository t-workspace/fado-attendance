"use client"

import { useEffect } from "react"
import { WifiOff } from "lucide-react"
import { useOnline } from "@/hooks/use-online"

/** FR-003 — M16-02: đăng ký service worker tối giản (`public/sw.js`: chỉ trang offline, không cache dữ liệu). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {})
  }, [])
  return null
}

/** STYLE_DESIGN §6 "Mất mạng" — AC-006: banner cố định đầu màn hình khi máy mất mạng. */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="alert"
      className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-destructive px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pb-2 text-center text-sm font-medium text-white"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      Không có kết nối — chấm công cần Internet
    </div>
  )
}
