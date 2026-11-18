import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Fingerprint } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { LoginForm } from "@/features/auth/components/login-form"
import { getCurrentUser } from "@/lib/auth"
import { passwordLoginEnabled, ssoLoginEnabled } from "@/lib/env"
import { safeReturnTo } from "@/lib/oidc"

export const metadata: Metadata = { title: "Đăng nhập" }

const ERRORS: Record<string, string> = {
  sso_disabled: "Fado SSO chưa mở ở bản demo — đăng nhập bằng email và mật khẩu.",
  state_mismatch: "Phiên đăng nhập bị gián đoạn. Bấm đăng nhập lại.",
  sso_failed: "Không đăng nhập được, vui lòng thử lại.",
  missing_claims: "Tài khoản Fado SSO thiếu email. Liên hệ IT.",
  account_disabled: "Tài khoản đã bị khoá — liên hệ Admin.",
}

/** SCR-001 — Đăng nhập (FR-001, FR-054; ADR-018): Phase demo email + mật khẩu, nút Fado SSO báo "mở ở bản chính thức". */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams
  const returnTo = safeReturnTo(typeof sp.returnTo === "string" ? sp.returnTo : undefined)
  if (await getCurrentUser()) redirect(returnTo)
  const error = typeof sp.error === "string" ? ERRORS[sp.error] ?? ERRORS.sso_failed : null
  const passwordEnabled = passwordLoginEnabled()

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Fingerprint className="size-8" aria-hidden />
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Fado Chấm công</h1>
          {passwordEnabled && <Badge variant="warning">Bản demo</Badge>}
        </div>
        <p className="text-muted-foreground">Chấm công bằng vân tay/FaceID trên Wi-Fi văn phòng.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <LoginForm returnTo={returnTo} passwordEnabled={passwordEnabled} ssoEnabled={ssoLoginEnabled()} />
    </main>
  )
}
