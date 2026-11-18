"use client"

import { useEffect, useState } from "react"
import { Volume2, VolumeX } from "lucide-react"
import { cn } from "@/lib/utils"
import { canSpeakVietnamese, setVoiceEnabled, speakGreeting, voiceEnabled } from "../greeting-voice"

/**
 * M12-08 — nút loa cạnh lời chúc (biên nhận SCR-003, popup hộp quà): đang bật → chạm để tắt giọng đọc trên máy này;
 * đang tắt → chạm để bật và nghe lại câu chúc. Máy không có giọng tiếng Việt → không hiện nút.
 */
export function GreetingVoiceToggle({ text, className }: { text: string; className?: string }) {
  const [supported, setSupported] = useState(false)
  // Nút chỉ hiện sau khi biết máy có giọng tiếng Việt (sau hydrate) → đọc localStorage ngay lúc khởi tạo không lệch SSR
  const [on, setOn] = useState(() => (typeof window === "undefined" ? true : voiceEnabled()))

  useEffect(() => {
    let alive = true
    void canSpeakVietnamese().then((ok) => alive && setSupported(ok))
    return () => {
      alive = false
    }
  }, [])

  if (!supported) return null

  function toggle() {
    const next = !on
    setOn(next)
    setVoiceEnabled(next)
    if (next) void speakGreeting(text, { force: true })
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Tắt giọng đọc lời chúc" : "Bật giọng đọc lời chúc"}
      title={on ? "Tắt giọng đọc" : "Bật giọng đọc"}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {on ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
    </button>
  )
}
