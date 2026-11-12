"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { startAuthentication } from "@simplewebauthn/browser"
import { Fingerprint, Loader2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { formatDuration } from "../engine/work-minutes"
import { DAY_STATUS, formatCredit, MSG_NOT_WORKDAY } from "../labels"
import { startCheck, submitCheck } from "../actions"
import type { CheckReceipt } from "../check"

type Phase = "idle" | "network" | "sign" | "saving"
const PHASE_LABEL: Record<Phase, string> = {
  idle: "",
  network: "Đang kiểm tra Wi-Fi…",
  sign: "Xác thực vân tay / FaceID…",
  saving: "Đang ghi nhận…",
}

/** Gợi ý bước tiếp theo cho một số lỗi (STYLE_DESIGN §6: câu dễ hiểu + cách xử lý). */
const ERROR_LINK: Record<string, { href: string; label: string }> = {
  DEVICE_NOT_REGISTERED: { href: "/me/device", label: "Đăng ký thiết bị" },
  DEVICE_REVOKED: { href: "/me/device", label: "Đăng ký lại thiết bị" },
  DEVICE_EXCEPTION_EXPIRED: { href: "/me/device", label: "Đăng ký thiết bị" },
  NOT_CHECKED_IN: { href: "/requests", label: "Tạo đơn bù công" },
}

/** Lời chúc mặc định — kho câu chúc (FR-013) thay ở M4-02. */
function greeting(r: CheckReceipt, name: string) {
  return r.kind === "IN" ? `Chào ${name}! Chúc bạn làm việc thật vui ☀️` : `Hẹn mai gặp lại, ${name}! 👋`
}

/**
 * SCR-002 nút Chấm duy nhất (tự đổi Chấm vào ↔ Chấm ra) + SCR-003 biên nhận (UC-003, UC-004).
 * Luồng: kiểm Wi-Fi (API-015) → vân tay/FaceID → ghi nhận (API-016) → biên nhận. Không cập nhật lạc quan.
 */
export function CheckButton({ kind, firstName }: { kind: "IN" | "OUT"; firstName: string }) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>("idle")
  const [error, setError] = useState<{ code: string; message: string } | null>(null)
  const [receipt, setReceipt] = useState<CheckReceipt | null>(null)
  const busy = phase !== "idle"

  async function check() {
    setError(null)
    const idempotencyKey = crypto.randomUUID()
    try {
      setPhase("network")
      const s = await startCheck({ kind })
      if (!s.ok) return setError(s.error)

      let payload: Parameters<typeof submitCheck>[0]
      if (s.data.mode === "PASSKEY") {
        setPhase("sign")
        try {
          const assertion = await startAuthentication({ optionsJSON: s.data.options })
          payload = { kind, assertion, idempotencyKey }
        } catch (e) {
          const name = (e as { name?: string })?.name
          return setError({
            code: "CANCELLED",
            message: name === "NotAllowedError" || name === "AbortError" ? "Bạn đã hủy xác thực" : "Máy chưa xác thực được, vui lòng thử lại",
          })
        }
      } else {
        payload = { kind, challenge: s.data.challenge, idempotencyKey }
      }

      setPhase("saving")
      const r = await submitCheck(payload)
      if (!r.ok) return setError(r.error)
      setReceipt(r.data)
    } catch {
      setError({ code: "NETWORK", message: "Không có kết nối — chấm công cần Internet, vui lòng thử lại" })
    } finally {
      setPhase("idle")
    }
  }

  const link = error ? ERROR_LINK[error.code] : undefined

  return (
    <>
      <Button size="lg" className="h-16 w-full gap-3 rounded-2xl text-lg font-bold" onClick={check} disabled={busy} aria-busy={busy}>
        {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <Fingerprint className="size-7" aria-hidden />}
        {busy ? PHASE_LABEL[phase] : kind === "IN" ? "Chấm vào" : "Chấm ra"}
      </Button>
      {error && (
        <div role="alert" className="-mt-2 flex flex-col items-center gap-2 text-center text-sm text-destructive">
          <p>{error.message}</p>
          {link && (
            <Link href={link.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {link.label}
            </Link>
          )}
        </div>
      )}

      <Sheet
        open={!!receipt}
        onOpenChange={(open) => {
          if (!open) {
            setReceipt(null)
            router.refresh()
          }
        }}
      >
        <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-2xl pb-6">
          {receipt && (
            <>
              <SheetHeader className="items-center text-center">
                <SheetTitle className="text-base font-medium text-muted-foreground">
                  {receipt.kind === "IN" ? "Chấm vào" : "Chấm ra"} thành công
                </SheetTitle>
                <p className="text-[56px] leading-none font-extrabold tracking-tighter tabular-nums">{receipt.time}</p>
                {receipt.kind === "OUT" && receipt.workMinutes !== undefined && (
                  <p className="text-lg font-semibold">
                    Ra {receipt.time} · làm {formatDuration(receipt.workMinutes)}
                  </p>
                )}
                {receipt.kind === "OUT" && receipt.dayStatus && receipt.workday && (
                  <Badge variant={DAY_STATUS[receipt.dayStatus].variant}>
                    {DAY_STATUS[receipt.dayStatus].label} · {formatCredit(receipt.credit ?? 0)}
                  </Badge>
                )}
                {!receipt.workday && (
                  <Badge variant="secondary">
                    {MSG_NOT_WORKDAY}
                    {receipt.calendarName ? ` (${receipt.calendarName})` : ""}
                  </Badge>
                )}
                {!receipt.workday && <p className="text-sm text-muted-foreground">Lần chấm đã được ghi nhận nhưng không tính công.</p>}
                {receipt.after20h && <Badge variant="warning">Ra sau 20:00 — chỉ tính đến 20:00</Badge>}
                {receipt.source === "DEVICE_EXCEPTION" && <Badge variant="secondary">Ngoại lệ thiết bị</Badge>}
                <SheetDescription className="text-base text-foreground">{greeting(receipt, firstName)}</SheetDescription>
              </SheetHeader>
              <SheetFooter className="px-4">
                <Button
                  className="h-12 w-full text-base"
                  onClick={() => {
                    setReceipt(null)
                    router.refresh()
                  }}
                >
                  Xong
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
