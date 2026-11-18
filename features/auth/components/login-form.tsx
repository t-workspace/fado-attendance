"use client"

import { useActionState, useState } from "react"
import { Eye, EyeOff, Info, KeyRound, LogIn } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { passwordLogin, type LoginState } from "../actions"

/**
 * SCR-001 — form đăng nhập (FR-054, ADR-018). Phase demo: email + mật khẩu là cách chính; nút Fado SSO vẫn hiện nhưng chưa mở →
 * bấm thì báo "SSO dùng ở bản chính thức". Phase chính thức: tắt AUTH_PASSWORD_LOGIN, bật AUTH_SSO_LOGIN → chỉ còn nút SSO.
 */
export function LoginForm({
  returnTo, passwordEnabled, ssoEnabled,
}: { returnTo: string; passwordEnabled: boolean; ssoEnabled: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(passwordLogin, null)
  const [show, setShow] = useState(false)
  const [ssoNotice, setSsoNotice] = useState(false)
  const ssoHref = `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`

  return (
    <div className="flex flex-col gap-4">
      {passwordEnabled && (
        <form action={action} className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm" noValidate>
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-email">Email công ty</Label>
            <Input
              id="login-email" name="email" type="email" inputMode="email" autoComplete="username" required autoFocus
              placeholder="ten@fadogroup.com.au" defaultValue={state?.email ?? ""} className="h-11 text-base"
              aria-invalid={!!state?.error || undefined}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-password">Mật khẩu</Label>
            <div className="relative">
              <Input
                id="login-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required
                className="h-11 pr-11 text-base" aria-invalid={!!state?.error || undefined}
              />
              <button
                type="button" onClick={() => setShow((s) => !s)}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
                aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
          </div>
          {state?.error && (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            <KeyRound aria-hidden /> {pending ? "Đang đăng nhập…" : "Đăng nhập"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Quên mật khẩu? Nhờ Admin đặt lại.</p>
        </form>
      )}

      {passwordEnabled && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> hoặc <span className="h-px flex-1 bg-border" />
        </div>
      )}

      {ssoEnabled ? (
        <a href={ssoHref} className={cn(buttonVariants({ size: "lg", variant: passwordEnabled ? "outline" : "default" }), "h-12 text-base")}>
          <LogIn aria-hidden /> Đăng nhập bằng tài khoản Fado (SSO)
        </a>
      ) : (
        <Button type="button" size="lg" variant="outline" className="h-12 text-base" onClick={() => setSsoNotice(true)}>
          <LogIn aria-hidden /> Đăng nhập bằng tài khoản Fado (SSO)
        </Button>
      )}

      <AlertDialog open={ssoNotice} onOpenChange={setSsoNotice}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Info className="size-5 text-primary" aria-hidden /> Fado SSO mở ở bản chính thức
            </AlertDialogTitle>
            <AlertDialogDescription>
              Bản demo đăng nhập bằng email công ty và mật khẩu do HR / Admin cấp. Khi dùng chính thức, bạn chỉ cần bấm nút này và đăng
              nhập bằng tài khoản Fado — form email, mật khẩu sẽ được gỡ bỏ. Dữ liệu chấm công, điểm của bạn giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setSsoNotice(false)}>Đã hiểu, dùng email</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
