"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, ImageUp, Loader2, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { canUseLiveCamera, captureVideoFrame, compressSelfie } from "../selfie-client"

type Shot = { base64: string; previewUrl: string }

/**
 * FR-022 / M12-05 — chụp selfie trong app trước khi chấm vào / ra: camera trước hiện ngay trong khung (getUserMedia), chụp →
 * xem lại → "Dùng ảnh này". Máy không mở được camera trong app (HTTP, từ chối quyền, không có camera) → chọn / chụp ảnh từ
 * máy, hoặc chấm không có ảnh. Ảnh lưu RustFS (bucket riêng tư), chỉ HR xem, tự xoá sau 60 ngày.
 */
type Props = {
  open: boolean
  kind: "IN" | "OUT"
  onCapture: (base64: string) => void
  /** "Chấm không có ảnh" */
  onSkip: () => void
  onClose: () => void
}

export function SelfieCamera({ open, onClose, ...rest }: Props) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-2xl pb-6">
        {/* Thân camera chỉ gắn khi mở: mỗi lần mở là trạng thái mới, đóng là tắt camera */}
        {open && <CameraBody {...rest} />}
      </SheetContent>
    </Sheet>
  )
}

const NO_LIVE = "Trình duyệt này không mở được camera trong app — chọn hoặc chụp ảnh từ máy."

function CameraBody({ kind, onCapture, onSkip }: Omit<Props, "open" | "onClose">) {
  const video = useRef<HTMLVideoElement | null>(null)
  const file = useRef<HTMLInputElement | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(() => (canUseLiveCamera() ? null : NO_LIVE))
  const [shot, setShot] = useState<Shot | null>(null)
  const [busy, setBusy] = useState(false)

  // Mở camera trước khi gắn; tắt hẳn (đèn camera tắt) khi đóng
  useEffect(() => {
    if (!canUseLiveCamera()) return
    let cancelled = false
    let s: MediaStream | null = null
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      .then((media) => {
        if (cancelled) return media.getTracks().forEach((t) => t.stop())
        s = media
        setStream(media)
      })
      .catch((e: unknown) => {
        const name = e instanceof DOMException ? e.name : ""
        setError(
          name === "NotAllowedError"
            ? "Bạn chưa cho phép dùng camera — bật quyền camera cho trang này, hoặc chọn ảnh từ máy."
            : name === "NotFoundError"
              ? "Máy này không có camera — chọn ảnh từ máy hoặc chấm không có ảnh."
              : "Không mở được camera — thử lại, hoặc chọn ảnh từ máy.",
        )
      })
    return () => {
      cancelled = true
      s?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream
  }, [stream, shot])

  useEffect(
    () => () => {
      if (shot) URL.revokeObjectURL(shot.previewUrl)
    },
    [shot],
  )

  async function take() {
    if (!video.current) return
    setBusy(true)
    try {
      setShot(await captureVideoFrame(video.current))
    } catch {
      setError("Chụp chưa được — thử lại")
    } finally {
      setBusy(false)
    }
  }

  async function onFile(f: File | undefined) {
    if (!f) return
    setBusy(true)
    try {
      onCapture(await compressSelfie(f))
    } catch {
      setError("Ảnh không đọc được — chụp lại")
    } finally {
      setBusy(false)
    }
  }

  const label = kind === "IN" ? "chấm vào" : "chấm ra"

  return (
    <>
      <SheetHeader className="text-center">
        <SheetTitle className="text-lg">Selfie {label}</SheetTitle>
        <SheetDescription>Nhìn thẳng camera, đủ sáng. Chỉ HR xem, tự xoá sau 60 ngày.</SheetDescription>
      </SheetHeader>

      <div className="px-4">
        <div className="relative mx-auto aspect-[3/4] w-full max-w-[300px] overflow-hidden rounded-2xl bg-muted">
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước cục bộ (blob:)
            <img src={shot.previewUrl} alt="Ảnh vừa chụp" className="size-full -scale-x-100 object-cover" />
          ) : stream ? (
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={() => setReady(true)}
              className="size-full -scale-x-100 object-cover"
              aria-label="Camera trước"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
              {error ? <Camera className="size-8" aria-hidden /> : <Loader2 className="size-8 animate-spin" aria-hidden />}
              <p>{error ?? "Đang mở camera…"}</p>
            </div>
          )}
          {/* Khung gợi ý đặt mặt */}
          {stream && !shot && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-[18%] top-[14%] bottom-[22%] rounded-[50%] border-2 border-white/70"
            />
          )}
        </div>
        {error && stream && (
          <p role="alert" className="mt-2 text-center text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      <SheetFooter className="px-4">
        {shot ? (
          <>
            <Button className="h-12 w-full text-base" disabled={busy} onClick={() => onCapture(shot.base64)}>
              Dùng ảnh này và {label}
            </Button>
            <Button variant="outline" className="h-12 w-full gap-2 text-base" disabled={busy} onClick={() => setShot(null)}>
              <RotateCcw aria-hidden /> Chụp lại
            </Button>
          </>
        ) : stream ? (
          <Button className="h-14 w-full gap-2 text-base" disabled={!ready || busy} onClick={take}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />} Chụp
          </Button>
        ) : (
          <Button
            className="h-12 w-full gap-2 text-base"
            disabled={busy}
            onClick={() => {
              if (file.current) {
                file.current.value = ""
                file.current.click()
              }
            }}
          >
            <ImageUp aria-hidden /> Chọn / chụp ảnh từ máy
          </Button>
        )}
        <Button variant="ghost" className="h-11 w-full text-base" disabled={busy} onClick={onSkip}>
          Chấm không có ảnh
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {kind === "IN"
            ? "Chấm vào không có ảnh vẫn được ghi nhận nhưng hôm nay không có hộp quà."
            : "Chấm ra không có ảnh vẫn được ghi nhận, gắn cờ Thiếu selfie."}
        </p>
      </SheetFooter>
    </>
  )
}
