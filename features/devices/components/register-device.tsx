"use client"

import { useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable, startRegistration } from "@simplewebauthn/browser"
import { Fingerprint, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { finishDeviceRegistration, startDeviceRegistration } from "../actions"
import { deviceKeyPublicJwk } from "../device-key-client"
import { guessDeviceLabel, MSG_UNSUPPORTED, registrationErrorMessage } from "../labels"

const noop = () => () => {}

/**
 * SCR-004 — nút "Đăng ký thiết bị này" (UC-002 bước 1–4; E1, E2 — AC-009, AC-010).
 * `replace`: đã có thiết bị (chờ duyệt / đang dùng) → nút phụ, thiết bị chờ duyệt cũ sẽ bị thay (E4).
 */
export function RegisterDevice({ replace = false }: { replace?: boolean }) {
  const router = useRouter()
  const supported = useSyncExternalStore(noop, browserSupportsWebAuthn, () => true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function register() {
    setBusy(true)
    setMessage(null)
    try {
      if (!(await platformAuthenticatorIsAvailable())) return setMessage(MSG_UNSUPPORTED)

      const start = await startDeviceRegistration()
      if (!start.ok) return setMessage(start.error.message)

      let attestation
      try {
        attestation = await startRegistration({ optionsJSON: start.data })
      } catch (e) {
        return setMessage(registrationErrorMessage(e))
      }

      // FR-021 — khóa thiết bị bổ sung (không xuất ra được, không đồng bộ); trình duyệt không hỗ trợ → null, server quyết
      const deviceKeyJwk = await deviceKeyPublicJwk()
      const done = await finishDeviceRegistration({ attestation, label: guessDeviceLabel(navigator.userAgent), deviceKeyJwk })
      if (!done.ok) return setMessage(done.error.message)
      toast.success("Đã gửi HR duyệt")
      router.refresh()
    } catch {
      setMessage("Không có kết nối, vui lòng thử lại")
    } finally {
      setBusy(false)
    }
  }

  if (!supported) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {MSG_UNSUPPORTED}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={replace ? "outline" : "default"}
        className="h-12 w-full text-base"
        onClick={register}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Fingerprint className="size-5" aria-hidden />}
        {busy ? "Đang đăng ký…" : replace ? "Đăng ký lại trên máy này" : "Đăng ký thiết bị này"}
      </Button>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  )
}
