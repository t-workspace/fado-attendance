"use client"

import { useState, useTransition } from "react"
import { Camera, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getSelfieUrl } from "../actions"

/**
 * SCR-016 — HR xem selfie của lần chấm vào (FR-023, API-023). URL ký sẵn hết hạn sau 5 phút, chỉ lấy khi bấm (không tải
 * ảnh của mọi người khi mở trang). Ảnh quá 60 ngày → "Ảnh đã hết hạn lưu" (AC-080).
 */
export function SelfieViewer({ eventId }: { eventId: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URL ký sẵn ngắn hạn từ storage nội bộ, không qua tối ưu ảnh
      <img src={url} alt="Ảnh selfie lúc chấm vào" className="mt-1 w-40 rounded-lg border object-cover" />
    )
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await getSelfieUrl({ eventId })
            if (r.ok) setUrl(r.data.url)
            else setError(r.error.message)
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />} Xem ảnh
      </Button>
      {error && <span className="text-muted-foreground">{error}</span>}
    </span>
  )
}
