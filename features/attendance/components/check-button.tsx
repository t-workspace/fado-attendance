"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { startAuthentication } from "@simplewebauthn/browser"
import { Camera, CircleCheck, Clock, Fingerprint, Loader2, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { signWithDeviceKey } from "@/features/devices/device-key-client"
import { GiftBoxOverlay } from "@/features/rewards/components/gift-box-overlay"
import { ReceiptRewards } from "@/features/rewards/components/receipt-rewards"
import { formatDuration, minuteOfDay, parseHm } from "../engine/work-minutes"
import { rememberCheckError } from "../last-error"
import { DAY_STATUS, formatCredit, MSG_NOT_WORKDAY } from "../labels"
import { startCheck, submitCheck } from "../actions"
import type { CheckReceipt, TodayRules } from "../check"
import { SelfieCamera } from "./selfie-camera"

type Phase = "idle" | "photo" | "network" | "sign" | "saving"
const PHASE_LABEL: Record<Phase, string> = {
  idle: "",
  photo: "Đang xử lý ảnh…",
  network: "Đang kiểm tra Wi-Fi…",
  sign: "Xác thực vân tay / FaceID…",
  saving: "Đang ghi nhận…",
}

/** Gợi ý bước tiếp theo cho một số lỗi (STYLE_DESIGN §6: câu dễ hiểu + cách xử lý). */
const ERROR_LINK: Record<string, { href: string; label: string }> = {
  DEVICE_NOT_REGISTERED: { href: "/me/device", label: "Đăng ký thiết bị" },
  DEVICE_REVOKED: { href: "/me/device", label: "Đăng ký lại thiết bị" },
  DEVICE_KEY_INVALID: { href: "/me/device", label: "Đăng ký lại thiết bị" },
  POLICY_NOT_ACCEPTED: { href: "/policy", label: "Đọc nội quy" },
  DEVICE_EXCEPTION_EXPIRED: { href: "/me/device", label: "Đăng ký thiết bị" },
  NOT_CHECKED_IN: { href: "/requests/new?kind=CORRECTION", label: "Tạo đơn bù công" },
  ALREADY_CHECKED_OUT: { href: "/requests/new?kind=CORRECTION", label: "Tạo đơn bù công" },
  OUTSIDE_CHECK_WINDOW: { href: "/policy?tab=rules", label: "Xem quy tắc chấm công" },
}

/** M12-03 — câu nhắc khi chấm vào muộn (biên nhận / popup hộp quà). */
function lateNote(r: CheckReceipt): string | null {
  if (r.kind !== "IN" || !r.workday) return null
  if (r.tooLate) return `Vào sau ${r.lateLimit} — hôm nay mất buổi sáng, tối đa ½ công`
  if (r.late) return `Đi muộn (sau ${r.workStart}) — làm đủ 8 tiếng vẫn được 1 công`
  return null
}

/**
 * SCR-002 nút Chấm duy nhất (tự đổi Chấm vào ↔ Chấm ra) + SCR-003 biên nhận (UC-003, UC-004).
 * Luồng: kiểm Wi-Fi (API-015) → vân tay/FaceID → ghi nhận (API-016) → biên nhận. Không cập nhật lạc quan.
 */
type DeviceInfo = { label: string; registeredAt: string }

export function CheckButton({
  kind,
  boxKey,
  selfie = false,
  activeDevice = null,
  pendingDevice = null,
  checkedOut = false,
  times = null,
  outTime = null,
  timeZone = "Asia/Ho_Chi_Minh",
}: {
  kind: "IN" | "OUT"
  /** Khoá "đã mở hộp hôm nay" trên máy này (người + ngày công) */
  boxKey: string
  /** FR-022 / M12-05 — chụp selfie trước khi chấm vào và chấm ra (đã cấu hình storage RustFS) */
  selfie?: boolean
  /** M12-04 — đã chấm ra hôm nay: hết lượt chấm, không hiện nút */
  checkedOut?: boolean
  /** M12 — mốc giờ hôm nay để nhắc trước khi bấm (server vẫn kiểm lại) */
  times?: TodayRules | null
  outTime?: string | null
  timeZone?: string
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
  const [gift, setGift] = useState<{
    box: NonNullable<CheckReceipt["rewards"]["box"]>
    time: string
    greeting: string
    selfieSaved: boolean
    note: string | null
  } | null>(null)
  /** FR-022 / M12-05 — khung camera chụp selfie trước khi chấm */
  const [cameraOpen, setCameraOpen] = useState(false)
  const lastSelfie = useRef<{ base64: string } | "missing" | undefined>(undefined)
  const busy = phase !== "idle"
  // FR-029 — giữ lỗi gần nhất trên máy để gửi kèm "Báo lỗi chấm công"
  useEffect(() => {
    if (error) rememberCheckError(error)
    else if (signFailed) rememberCheckError({ code: "PASSKEY_FAILED", message: "Không xác thực được vân tay / FaceID" })
  }, [error, signFailed])
  const needSelfie = selfie
  // M12 — nhắc theo giờ hiện tại (giờ VN) trước khi bấm; tính lại mỗi 30 giây
  const [nowMin, setNowMin] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNowMin(minuteOfDay(new Date(), timeZone))
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [timeZone])
  const open = times ? parseHm(times.checkOpen) : null
  const close = times ? parseHm(times.checkClose) : null
  const late = times ? parseHm(times.lateLimit) : null
  const start = times ? parseHm(times.workStart) : null
  const beforeOpen = nowMin !== null && open !== null && nowMin < open
  const afterClose = nowMin !== null && close !== null && nowMin > close
  const hint =
    !times || nowMin === null
      ? null
      : beforeOpen
        ? `Chưa tới giờ chấm — mở từ ${times.checkOpen}`
        : afterClose
          ? `Đã hết giờ chấm (${times.checkClose}) — quên chấm thì tạo đơn bù công`
          : kind === "IN" && late !== null && nowMin > late
            ? `Đã quá ${times.lateLimit} — chấm vào bây giờ hôm nay tối đa ½ công. Nghỉ buổi sáng thì tạo đơn nghỉ phép nửa ngày.`
            : kind === "IN" && start !== null && nowMin > start
              ? `Đã quá ${times.workStart} — chấm vào bây giờ là đi muộn.`
              : null

  function closeReceipt() {
    setReceipt(null)
    router.refresh()
  }

  function onPress() {
    setError(null)
    if (needSelfie) setCameraOpen(true)
    else void check()
  }

  async function check(selfiePayload?: { base64: string } | "missing") {
    lastSelfie.current = selfiePayload // "Thử lại" sau lỗi Passkey dùng lại ảnh vừa chụp
    setCameraOpen(false)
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
          // FR-021 — ký cùng challenge bằng khóa thiết bị (không có khóa → server quyết theo REQUIRE_DEVICE_KEY)
          const deviceSignature = (await signWithDeviceKey(s.data.options.challenge)) ?? undefined
          payload = { kind, assertion, deviceSignature, idempotencyKey, selfie: selfiePayload }
        } catch {
          // Trình duyệt trả cùng một lỗi (NotAllowedError) cho "bấm hủy" và "máy này không có Passkey" — không phân biệt
          // được, nên popup nói cả hai khả năng và đưa hai lối ra: Thử lại / Đăng ký máy này.
          return setSignFailed(true)
        }
      } else {
        payload = { kind, challenge: s.data.challenge, idempotencyKey, selfie: selfiePayload }
      }

      setPhase("saving")
      const r = await submitCheck(payload)
      if (!r.ok) return setError(r.error)
      // FR-014 (PO 13/11): hộp quà là quà của lần chấm vào → nhận ngay sau khi chấm thành công
      if (r.data.kind === "IN" && r.data.rewards.box) {
        setGift({ box: r.data.rewards.box, time: r.data.time, greeting: r.data.greeting, selfieSaved: r.data.selfie === "SAVED", note: lateNote(r.data) })
      } else setReceipt(r.data)
      if (r.data.selfie === "MISSING" && r.data.kind === "OUT") toast.warning("Đã chấm ra — thiếu selfie")
    } catch {
      setError({ code: "NETWORK", message: "Không có kết nối — chấm công cần Internet, vui lòng thử lại" })
    } finally {
      setPhase("idle")
    }
  }

  const link = error ? ERROR_LINK[error.code] : undefined

  // M12-04 — đã chấm ra: hết lượt chấm hôm nay (không chấm ra lần 2)
  if (checkedOut && !receipt && !gift) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card p-4 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-success/15 text-success">
          <CircleCheck className="size-6" aria-hidden />
        </span>
        <p className="text-base font-semibold">Đã chấm xong hôm nay{outTime ? ` · ra ${outTime}` : ""}</p>
        <p className="text-sm text-muted-foreground">Mỗi ngày chấm vào một lần, chấm ra một lần. Chấm nhầm giờ ra thì tạo đơn bù công để HR sửa.</p>
        <Link href="/requests/new?kind=CORRECTION" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Tạo đơn bù công
        </Link>
      </div>
    )
  }

  return (
    <>
      <Button
        size="lg"
        className="h-16 w-full gap-3 rounded-2xl text-lg font-bold"
        onClick={onPress}
        disabled={busy || beforeOpen || afterClose}
        aria-busy={busy}
      >
        {busy ? (
          <Loader2 className="size-7 animate-spin" aria-hidden />
        ) : needSelfie ? (
          <Camera className="size-7" aria-hidden />
        ) : (
          <Fingerprint className="size-7" aria-hidden />
        )}
        {busy ? PHASE_LABEL[phase] : kind === "IN" ? "Chấm vào" : "Chấm ra"}
      </Button>
      {hint && !busy && !error && (
        <p className="-mt-2 flex items-start justify-center gap-1.5 text-center text-sm text-warning">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> {hint}
        </p>
      )}
      {needSelfie && !busy && !error && !beforeOpen && !afterClose && (
        <p className="-mt-2 text-center text-xs text-muted-foreground">
          Chụp một ảnh selfie khi chấm {kind === "IN" ? "vào" : "ra"} — chỉ HR xem, tự xoá sau 60 ngày.
        </p>
      )}
      {error && (
        <div role="alert" className="-mt-2 flex flex-col items-center gap-2 text-center text-sm text-destructive">
          <p>{error.message}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {link && (
              <Link href={link.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {link.label}
              </Link>
            )}
            <Link href="/me?report=1" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Báo lỗi chấm công
            </Link>
          </div>
        </div>
      )}

      {/* FR-022 / M12-05 — camera trong app; không mở được → chọn ảnh từ máy / chấm không có ảnh (lần vào: không hộp quà — A-45) */}
      {needSelfie && (
        <SelfieCamera
          open={cameraOpen}
          kind={kind}
          onCapture={(base64) => void check({ base64 })}
          onSkip={() => void check("missing")}
          onClose={() => setCameraOpen(false)}
        />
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
            <Button className="h-12 w-full text-base" onClick={() => check(lastSelfie.current)}>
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
                {receipt.after20h && <Badge variant="warning">Ra sau {times?.checkClose ?? "20:00"} — chỉ tính đến {times?.checkClose ?? "20:00"}</Badge>}
                {receipt.source === "DEVICE_EXCEPTION" && <Badge variant="secondary">Ngoại lệ thiết bị</Badge>}
                {/* FR-022 — AC-076 / AC-077 */}
                {receipt.selfie === "SAVED" && <Badge variant="success">📷 Đã lưu ảnh</Badge>}
                {receipt.selfie === "MISSING" && (
                  <Badge variant="warning">{receipt.kind === "IN" ? "Thiếu selfie — hôm nay không có hộp quà" : "Thiếu selfie"}</Badge>
                )}
                {lateNote(receipt) && <Badge variant="warning">{lateNote(receipt)}</Badge>}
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
          intro={{ time: gift.time, greeting: gift.greeting, selfieSaved: gift.selfieSaved, note: gift.note }}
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
