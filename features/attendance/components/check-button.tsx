"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { startAuthentication } from "@simplewebauthn/browser"
import { CircleCheck, Clock, Fingerprint, Loader2, Smartphone } from "lucide-react"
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
  POLICY_NOT_ACCEPTED: { href: "/policy#noi-quy", label: "Đọc nội quy" },
  DEVICE_EXCEPTION_EXPIRED: { href: "/me/device", label: "Đăng ký thiết bị" },
  NOT_CHECKED_IN: { href: "/requests/new?kind=CORRECTION", label: "Tạo đơn bù công" },
  ALREADY_CHECKED_OUT: { href: "/requests/new?kind=CORRECTION", label: "Tạo đơn bù công" },
  OUTSIDE_CHECK_WINDOW: { href: "/policy#gio-lam", label: "Xem quy tắc chấm công" },
}

/**
 * M12-03 — câu nhắc khi chấm vào sau hạn vào muộn (biên nhận / popup hộp quà). Đi muộn thường không nhắc ở đây: nút
 * Chấm đã báo trước khi bấm, nhắc lại chỉ thêm chữ (PO 16/11).
 */
function lateNote(r: CheckReceipt): string | null {
  if (r.kind !== "IN" || !r.workday || !r.tooLate) return null
  return `Vào sau ${r.lateLimit} — hôm nay tối đa ½ công`
}

/** Lời chúc tạm biệt tự thêm "Hôm nay bạn làm …" (AC-040) — biên nhận đã có dòng giờ làm nên bỏ phần lặp. */
function stripWorkSuffix(greeting: string): string {
  return greeting.replace(/\s*(·\s*)?Hôm nay bạn làm [^·]*$/u, "").trim()
}

/** Các lưu ý cần đọc trên biên nhận — gom một khối thay vì nhiều badge rời. */
function receiptNotes(r: CheckReceipt, checkClose: string): string[] {
  const notes: string[] = []
  if (!r.workday) notes.push(`${MSG_NOT_WORKDAY}${r.calendarName ? ` (${r.calendarName})` : ""} — đã ghi nhận nhưng không tính công`)
  if (r.after20h) notes.push(`Ra sau ${checkClose} — chỉ tính đến ${checkClose}`)
  const late = lateNote(r)
  if (late) notes.push(late)
  if (r.source === "DEVICE_EXCEPTION") notes.push("Chấm bằng ngoại lệ thiết bị")
  return notes
}

/** FR-022 — AC-076 / AC-077: trạng thái selfie báo bằng toast (thông báo ngoài), không chen vào biên nhận. */
function toastSelfie(r: CheckReceipt) {
  if (r.selfie === "SAVED") toast.success("Đã lưu ảnh selfie")
  else if (r.selfie === "MISSING")
    toast.warning(r.kind === "IN" ? "Thiếu selfie — hôm nay không có hộp quà" : "Đã chấm ra — thiếu selfie")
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
        setGift({ box: r.data.rewards.box, time: r.data.time, greeting: r.data.greeting, note: lateNote(r.data) })
      } else setReceipt(r.data)
      toastSelfie(r.data)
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
        <p className="text-sm text-muted-foreground">Chấm nhầm giờ ra? Tạo đơn bù công với giờ ra thật, quản lý duyệt là xong.</p>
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
        {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <Fingerprint className="size-7" aria-hidden />}
        {busy ? PHASE_LABEL[phase] : kind === "IN" ? "Chấm vào" : "Chấm ra"}
      </Button>
      {hint && !busy && !error && (
        <p className="-mt-2 flex items-start justify-center gap-1.5 text-center text-sm text-warning">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> {hint}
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
              <SheetHeader className="items-center gap-2 text-center">
                <SheetTitle className="flex items-center gap-1.5 text-sm font-semibold text-success">
                  <CircleCheck className="size-4" aria-hidden />
                  {receipt.kind === "IN" ? "Chấm vào" : "Chấm ra"} thành công
                </SheetTitle>
                <p className="text-[56px] leading-none font-extrabold tracking-tighter tabular-nums">{receipt.time}</p>
                {/* Một dòng tóm tắt: giờ làm + loại công (giờ ra đã là số lớn ở trên) */}
                {receipt.kind === "OUT" && receipt.workday && (receipt.workMinutes !== undefined || receipt.dayStatus) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-base">
                    {receipt.workMinutes !== undefined && (
                      <span className="text-muted-foreground">
                        Làm <b className="font-semibold text-foreground">{formatDuration(receipt.workMinutes)}</b>
                      </span>
                    )}
                    {receipt.dayStatus && (
                      <Badge variant={DAY_STATUS[receipt.dayStatus].variant}>
                        {DAY_STATUS[receipt.dayStatus].label} · {formatCredit(receipt.credit ?? 0)}
                      </Badge>
                    )}
                  </div>
                )}
                {/* FR-013 — lời chúc từ kho câu (server chọn); bỏ đuôi giờ làm tự thêm vì đã có ở dòng tóm tắt */}
                <SheetDescription className="max-w-xs text-sm text-muted-foreground">
                  {receipt.kind === "OUT" ? stripWorkSuffix(receipt.greeting) : receipt.greeting}
                </SheetDescription>
              </SheetHeader>
              {receiptNotes(receipt, times?.checkClose ?? "20:00").length > 0 && (
                <ul className="mx-4 flex flex-col gap-1 rounded-xl bg-warning/10 px-3 py-2 text-left text-sm text-warning">
                  {receiptNotes(receipt, times?.checkClose ?? "20:00").map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              )}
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
          intro={{ time: gift.time, greeting: gift.greeting, note: gift.note }}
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
