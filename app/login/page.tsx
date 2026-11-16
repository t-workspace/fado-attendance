import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Fingerprint, LogIn } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getCurrentUser } from "@/lib/auth"
import { devLoginEnabled } from "@/lib/env"
import { safeReturnTo } from "@/lib/oidc"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Đăng nhập" }

const ERRORS: Record<string, string> = {
  sso_not_configured: "Chưa cấu hình mã đăng nhập Fado SSO trên máy này. Dùng đăng nhập thử bên dưới, hoặc điền OIDC_CLIENT_SECRET.",
  state_mismatch: "Phiên đăng nhập bị gián đoạn. Bấm đăng nhập lại.",
  sso_failed: "Không đăng nhập được, vui lòng thử lại.",
  missing_claims: "Tài khoản Fado SSO thiếu email. Liên hệ IT.",
  dev_seed_missing: "Chưa có người dùng thử. Chạy pnpm db:seed.",
}

const DEV_USERS = [
  { as: "employee", label: "Nhân viên" },
  { as: "employee2", label: "Nhân viên 2" },
  { as: "newbie", label: "Nhân viên mới (chờ onboarding)" },
  { as: "manager", label: "Manager (duyệt đơn)" },
  { as: "bod", label: "BOD (không chấm công)" },
  { as: "hr", label: "HR" },
  { as: "admin", label: "Admin hệ thống" },
  { as: "solace", label: "Quản lý Solace" },
]

/** SCR-001 — Đăng nhập (FR-001). */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams
  const returnTo = safeReturnTo(typeof sp.returnTo === "string" ? sp.returnTo : undefined)
  if (await getCurrentUser()) redirect(returnTo)
  const error = typeof sp.error === "string" ? ERRORS[sp.error] ?? ERRORS.sso_failed : null
  const q = `returnTo=${encodeURIComponent(returnTo)}`

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <Fingerprint className="size-8" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Fado Chấm công</h1>
        <p className="text-muted-foreground">Chấm công bằng vân tay/FaceID trên Wi-Fi văn phòng.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <a href={`/api/auth/login?${q}`} className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}>
        <LogIn aria-hidden /> Đăng nhập bằng tài khoản Fado
      </a>

      {devLoginEnabled() && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Đăng nhập thử (chỉ trên máy làm việc)</CardTitle>
            <CardDescription>Dùng người dùng giả để xem từng khu theo vai trò. Không có trên bản thật.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {DEV_USERS.map((u) => (
              <a key={u.as} href={`/api/auth/dev-login?as=${u.as}&${q}`} className={buttonVariants({ variant: "outline" })}>
                {u.label}
              </a>
            ))}
          </CardContent>
        </Card>
      )}
    </main>
  )
}
