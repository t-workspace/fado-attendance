"use client"

import { useState } from "react"

/** SCR-016 — ảnh selfie cho HR (URL ký 5 phút). Ảnh không còn trên storage → báo thay vì hiện ảnh vỡ. */
export function SelfieImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span className="text-muted-foreground">Không tải được ảnh (ảnh đã bị xoá khỏi kho lưu trữ)</span>
  return (
    <a href={src} target="_blank" rel="noreferrer" className="inline-block">
      {/* eslint-disable-next-line @next/next/no-img-element -- URL ký sẵn ngắn hạn từ storage nội bộ */}
      <img src={src} alt={alt} onError={() => setFailed(true)} className="mt-1 h-40 w-auto rounded-lg border object-cover" />
    </a>
  )
}
