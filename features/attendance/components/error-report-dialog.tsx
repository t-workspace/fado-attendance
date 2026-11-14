"use client"

import { useState, useTransition } from "react"
import { ChevronRight, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { submitErrorReport } from "../hr-actions"
import { readLastCheckError, type LastCheckError } from "../last-error"

/** Ảnh chụp thông tin thiết bị gửi kèm (không lọc — SYSTEM_DESIGN §4.5 `client_info`). */
function clientInfo(): Record<string, string | number | boolean | null> {
  const ua = navigator.userAgent
  const platform = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "macOS" : "Khác"
  const browser = /CriOS|Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : /Firefox/.test(ua) ? "Firefox" : "Khác"
  return {
    platform, browser, userAgent: ua.slice(0, 500), screen: `${screen.width}×${screen.height}`, language: navigator.language,
    online: navigator.onLine, standalone: window.matchMedia("(display-mode: standalone)").matches, page: location.pathname,
    sentAt: new Date().toISOString(),
  }
}

/** SCR-009 — "Báo lỗi chấm công" (FR-029, AC-096): mô tả + giờ, thiết bị, lỗi cuối cùng app ghi nhận → HR (SCR-014). */
export function ErrorReportDialog({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [last, setLast] = useState<LastCheckError | null>(null)
  const [pending, start] = useTransition()

  function openDialog() {
    setLast(readLastCheckError())
    setOpen(true)
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        if (o) setLast(readLastCheckError())
        setOpen(o)
        if (!o) setError(null)
      }}
    >
      <button type="button" onClick={openDialog} className="flex w-full items-center gap-3 py-3 text-left">
        <TriangleAlert className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">Báo lỗi chấm công</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Báo lỗi chấm công</AlertDialogTitle>
          <AlertDialogDescription>HR nhận được mô tả của bạn kèm giờ gửi, loại điện thoại và lỗi gần nhất app ghi nhận.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-msg">Bạn gặp lỗi gì?</Label>
          <Textarea id="report-msg" value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} aria-invalid={!!error} placeholder="VD: Bấm Chấm vào lúc 08:25 báo lỗi Wi-Fi dù đang ở văn phòng" />
          {last && (
            <p className="text-xs text-muted-foreground">
              Lỗi gần nhất: {last.message} ({last.code})
            </p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
          <Button
            disabled={pending}
            onClick={() => {
              if (!message.trim()) return setError("Vui lòng mô tả lỗi bạn gặp")
              start(async () => {
                const res = await submitErrorReport({ message, lastErrorCode: last?.code ?? null, clientInfo: { ...clientInfo(), lastErrorMessage: last?.message ?? null, lastErrorAt: last?.at ?? null } })
                if (res.ok) {
                  toast.success("Đã gửi HR — HR sẽ kiểm tra và liên hệ bạn")
                  setMessage("")
                  setOpen(false)
                } else setError(res.error.message)
              })
            }}
          >
            {pending ? "Đang gửi…" : "Gửi HR"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
