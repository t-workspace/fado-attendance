"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import jsQR from "jsqr"
import { Camera, CameraOff, CircleCheck, Loader2, ScanLine, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { confirmRedemption, lookupRedemption } from "../actions"
import { formatVnd } from "../engine"
import type { CounterView } from "../redemptions"

const STATUS: Record<CounterView["status"], { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "reward" }> = {
  HELD: { label: "Đang giữ — chưa giao", variant: "reward" },
  DELIVERED: { label: "Đã giao · phiếu đã dùng", variant: "success" },
  EXPIRED: { label: "Phiếu đã hết hạn", variant: "destructive" },
  CANCELLED: { label: "Phiếu đã bị huỷ", variant: "destructive" },
}

/**
 * SCR-022 — quầy xác nhận phiếu (FR-040, AC-115, AC-119): quét QR bằng camera sau (jsQR) hoặc gõ mã 6 số → xem người,
 * món, điểm → "Đã giao" (trừ điểm). Màn hình lớn, chữ ≥ 20px (STYLE_DESIGN SCR-022).
 */
export function CounterPanel() {
  const router = useRouter()
  const video = useRef<HTMLVideoElement | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const [scanning, setScanning] = useState(false)
  const [camError, setCamError] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [view, setView] = useState<CounterView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const busy = useRef(false)

  const lookup = useCallback((c: string) => {
    if (busy.current) return
    busy.current = true
    setError(null)
    start(async () => {
      const r = await lookupRedemption({ code: c })
      busy.current = false
      if (r.ok) {
        setView(r.data)
        setScanning(false)
      } else {
        setView(null)
        setError(r.error.message)
      }
    })
  }, [])

  // Camera sau + đọc QR mỗi khung hình
  useEffect(() => {
    if (!scanning) return
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop())
        stream = s
        if (!video.current) return
        video.current.srcObject = s
        void video.current.play()
        const loop = () => {
          if (stopped) return
          const v = video.current, c = canvas.current
          if (v && c && v.readyState >= 2 && v.videoWidth) {
            c.width = v.videoWidth
            c.height = v.videoHeight
            const ctx = c.getContext("2d", { willReadFrequently: true })!
            ctx.drawImage(v, 0, 0)
            const found = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" })
            if (found?.data) {
              lookup(found.data)
              return
            }
          }
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      })
      .catch(() => {
        setCamError("Không mở được camera — gõ mã 6 số in dưới mã QR")
        setScanning(false)
      })
    if (!navigator.mediaDevices?.getUserMedia) queueMicrotask(() => {
      setCamError("Trình duyệt này không mở được camera — gõ mã 6 số")
      setScanning(false)
    })
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [scanning, lookup])

  function deliver() {
    if (!view) return
    start(async () => {
      const r = await confirmRedemption({ id: view.id })
      if (r.ok) {
        setView(r.data)
        toast.success(`Đã giao ${r.data.itemName} cho ${r.data.person}`)
        router.refresh()
      } else {
        setError(r.error.message)
        const again = await lookupRedemption({ code: view.id })
        if (again.ok) setView(again.data)
      }
    })
  }

  function reset() {
    setView(null)
    setError(null)
    setCode("")
  }

  const status = view ? STATUS[view.status] : null

  return (
    <div className="flex flex-col gap-4">
      {/* Vùng quét */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-muted">
        {scanning ? (
          <>
            <video ref={video} playsInline muted className="size-full object-cover" aria-label="Camera quét mã QR" />
            <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-2xl border-4 border-white/80" />
            <p className="absolute inset-x-0 bottom-3 text-center text-lg font-semibold text-white drop-shadow">Đưa mã QR vào khung</p>
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
            {camError ? <CameraOff className="size-10 text-muted-foreground" aria-hidden /> : <ScanLine className="size-10 text-muted-foreground" aria-hidden />}
            <p className="text-lg text-muted-foreground">{camError ?? "Bấm Quét mã để mở camera"}</p>
            <Button size="lg" className="h-14 gap-2 px-8 text-lg" onClick={() => { setCamError(null); setView(null); setError(null); setScanning(true) }}>
              <Camera aria-hidden /> Quét mã
            </Button>
          </div>
        )}
        <canvas ref={canvas} className="hidden" aria-hidden />
      </div>
      {scanning && (
        <Button variant="outline" className="h-12 text-lg" onClick={() => setScanning(false)}>
          Tắt camera
        </Button>
      )}

      {/* Gõ mã */}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (code.trim()) lookup(code.trim())
        }}
      >
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          placeholder="Mã 6 số"
          aria-label="Mã phiếu 6 số"
          className="h-14 text-center font-mono text-2xl tracking-[0.3em]"
        />
        <Button type="submit" size="lg" className="h-14 px-6 text-lg" disabled={pending || code.length !== 6}>
          Tìm
        </Button>
      </form>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 p-4 text-lg font-semibold text-destructive">
          <TriangleAlert className="size-6 shrink-0" aria-hidden /> {error}
        </p>
      )}

      {/* Kết quả */}
      {view && status && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 p-5">
          <Badge variant={status.variant} className="self-start text-base">{status.label}</Badge>
          <p className="text-2xl font-bold">{view.itemName}</p>
          <p className="text-xl">{view.person}</p>
          <p className="text-xl tabular-nums">
            <span className="font-bold text-reward">{view.points} điểm</span>{" "}
            <span className="text-base text-muted-foreground">({formatVnd(view.priceVnd)})</span>
          </p>
          {view.status === "DELIVERED" && view.confirmedAt && (
            <p className="flex items-center gap-2 text-lg text-success">
              <CircleCheck className="size-5" aria-hidden /> Đã giao lúc{" "}
              {new Date(view.confirmedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })}
              {view.confirmedBy ? ` · ${view.confirmedBy}` : ""}
            </p>
          )}
          {view.status === "HELD" ? (
            <Button size="lg" className="h-16 text-xl font-bold" disabled={pending} onClick={deliver}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CircleCheck aria-hidden />} Đã giao
            </Button>
          ) : (
            <Button size="lg" variant="outline" className="h-14 text-lg" onClick={reset}>
              Phiếu khác
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
