"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { startAuthentication } from "@simplewebauthn/browser"
import { Fingerprint, Loader2, Smartphone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { GiftBoxOverlay } from "@/features/rewards/components/gift-box-overlay"
import { ReceiptRewards } from "@/features/rewards/components/receipt-rewards"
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

/**
 * SCR-002 nút Chấm duy nhất (tự đổi Chấm vào ↔ Chấm ra) + SCR-003 biên nhận (UC-003, UC-004).
 * Luồng: kiểm Wi-Fi (API-015) → vân tay/FaceID → ghi nhận (API-016) → biên nhận. Không cập nhật lạc quan.
 */
type DeviceInfo = { label: string; registeredAt: string }

export function CheckButton({
  kind,
  boxKey,
  activeDevice = null,
  pendingDevice = null,
}: {
  kind: "IN" | "OUT"
  /** Khoá "đã mở hộp hôm nay" trên máy này (người + ngày công) */
  boxKey: string
  /** Máy đang dùng / máy mới chờ duyệt (server) — hiện trong popup khi máy đang cầm không ký được Passkey */
  activeDevice?: DeviceInfo | null
  pendingDevice?: DeviceInfo | null
}) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>("idle")
  const [error, setError] = useState<{ code: string; message: string } | null>(null)
  const [receipt, setReceipt] = useState<CheckReceipt | null>(null)
  const [signFailed, setSignFailed] = useState(false)
  /** Chấm vào có hộp → mở thẳng popup hộp quà (kèm giờ chấm + lời chúc), không qua biên nhận */
  const [gift, setGift] = useState<{ box: NonNullable<CheckReceipt["rewards"]["box"]>; time: string; greeting: string } | null>(null)
  const busy = phase !== "idle"

  function closeReceipt() {
    setReceipt(null)
    router.refresh()
  }

  async function check() {
    setError(null)
    setSignFailed(false)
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
        } catch {
          // Trình duyệt trả cùng một lỗi (NotAllowedError) cho "bấm hủy" và "máy này không có Passkey" — không phân biệt
          // được, nên popup nói cả hai khả năng và đưa hai lối ra: Thử lại / Đăng ký máy này.
          return setSignFailed(true)
        }
      } else {
        payload = { kind, challenge: s.data.challenge, idempotencyKey }
      }

      setPhase("saving")
      const r = await submitCheck(payload)
      if (!r.ok) return setError(r.error)
      // FR-014 (PO 13/11): hộp quà là quà của lần chấm vào → nhận ngay sau khi chấm thành công
      if (r.data.kind === "IN" && r.data.rewards.box) setGift({ box: r.data.rewards.box, time: r.data.time, greeting: r.data.greeting })
      else setReceipt(r.data)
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

      {/* Máy đang cầm không ký được Passkey của thiết bị đã đăng ký (máy mới, trình duyệt khác, xoá dữ liệu, hoặc bấm hủy) */}
      <Sheet open={signFailed} onOpenChange={setSignFailed}>
        <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-2xl pb-6">
          <SheetHeader className="items-center text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Smartphone className="size-6" aria-hidden />
            </span>
            <SheetTitle className="text-lg">Máy này chưa xác thực được</SheetTitle>
            <SheetDescription>
              Có thể bạn vừa bấm hủy, hoặc máy / trình duyệt này không có Passkey chấm công của bạn (đổi điện thoại, dùng
              trình duyệt khác, đã xoá dữ liệu).
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-2 px-4 text-sm">
            {activeDevice && (
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Thiết bị chấm công của bạn</p>
                <p className="font-medium">{activeDevice.label}</p>
                <p className="text-xs text-muted-foreground">Đăng ký lúc {activeDevice.registeredAt}</p>
              </div>
            )}
            {pendingDevice && (
              <p className="text-muted-foreground">
                Máy mới <b className="text-foreground">{pendingDevice.label}</b> đang chờ HR duyệt — duyệt xong bạn chấm trên máy đó.
              </p>
            )}
          </div>
          <SheetFooter className="px-4">
            <Button className="h-12 w-full text-base" onClick={check}>
              Thử lại
            </Button>
            <Link href="/me/device" className={cn(buttonVariants({ variant: "outline" }), "h-12 w-full text-base")}>
              Đăng ký máy này
            </Link>
            <p className="text-center text-xs text-muted-foreground">
              Máy mới cần HR duyệt{activeDevice ? `; trong lúc chờ, ${activeDevice.label} vẫn chấm được` : ""}.
            </p>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={!!receipt}
        onOpenChange={(open) => {
          if (!open) closeReceipt()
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
                {/* FR-013 — lời chúc từ kho câu (server chọn) */}
                <SheetDescription className="text-base text-foreground">{receipt.greeting}</SheetDescription>
              </SheetHeader>
              <div className="px-4">
                <ReceiptRewards
                  kind={receipt.kind}
                  workday={receipt.workday}
                  rewards={receipt.rewards}
                  streak={receipt.streak}
                />
              </div>
              <SheetFooter className="px-4">
                <Button className="h-12 w-full text-base" onClick={closeReceipt}>
                  Xong
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* FR-014 — chấm vào thành công → popup hộp quà ngay (giờ chấm + lời chúc ở đầu); (x) đóng được, mở lại ở thẻ Hôm nay */}
      {gift && (
        <GiftBoxOverlay
          box={gift.box}
          boxKey={boxKey}
          intro={{ time: gift.time, greeting: gift.greeting }}
          open
          onClose={() => {
            setGift(null)
            router.refresh()
          }}
        />
      )}
    </>
  )
}
