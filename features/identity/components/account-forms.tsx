"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { KeyRound, Lock, LockOpen, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { createUser, resetPassword, setUserDisabled, setUserRoles } from "../actions"

/** Mật khẩu tạm dễ đọc (không ký tự dễ nhầm), có chữ và số — người dùng đổi sau khi đăng nhập. */
function tempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
  const digits = "23456789"
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0]! % s.length]
  return Array.from({ length: 6 }, () => pick(letters)).join("") + Array.from({ length: 4 }, () => pick(digits)).join("")
}

/**
 * FR-055 / API-073 — tạo tài khoản (HR, Admin — `user.create`). Onboarding đầy đủ (phân công) làm ở SCR-024; luồng tự đăng ký /
 * onboarding tự động để Phase sau. Mật khẩu tạm hiện một lần để HR / Admin gửi cho nhân viên.
 */
export function CreateUserButton({ label = "Thêm người dùng" }: { label?: string }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState({ email: "", fullName: "", employeeCode: "", password: "" })
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const err = (f: string) => (error?.field === f ? error.message : null)
  const reset = () => {
    setV({ email: "", fullName: "", employeeCode: "", password: tempPassword() })
    setError(null)
  }

  return (
    <>
      <Button type="button" onClick={() => (reset(), setOpen(true))}>
        <UserPlus aria-hidden /> {label}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Tạo tài khoản</SheetTitle>
            <SheetDescription>Người dùng đăng nhập bằng email công ty và mật khẩu tạm này (bản demo). Sau đó HR thêm phân công ở mục Nhân viên.</SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-1 flex-col gap-4 overflow-y-auto px-4"
            onSubmit={(e) => {
              e.preventDefault()
              setError(null)
              start(async () => {
                const r = await createUser({ ...v, employeeCode: v.employeeCode || null })
                if (!r.ok) return setError({ field: r.field, message: r.error.message })
                toast.success(`Đã tạo tài khoản ${v.email} — gửi mật khẩu tạm cho người dùng`)
                setOpen(false)
                router.refresh()
              })
            }}
          >
            {([
              ["email", "Email công ty", "email", "ten@fadogroup.com.au"],
              ["fullName", "Họ tên", "text", "Nguyễn Văn A"],
              ["employeeCode", "Mã nhân viên (không bắt buộc)", "text", "FD.123"],
              ["password", "Mật khẩu tạm", "text", ""],
            ] as const).map(([f, label, type, ph]) => (
              <div key={f} className="flex flex-col gap-1.5">
                <Label htmlFor={`cu-${f}`}>{label}</Label>
                <Input
                  id={`cu-${f}`} type={type} value={v[f]} placeholder={ph} autoComplete="off"
                  onChange={(e) => setV({ ...v, [f]: e.target.value })} aria-invalid={!!err(f) || undefined}
                  className={f === "password" ? "h-9 font-mono" : "h-9"}
                />
                {err(f) ? (
                  <p role="alert" className="text-sm text-destructive">{err(f)}</p>
                ) : f === "password" ? (
                  <p className="text-xs text-muted-foreground">Tối thiểu 8 ký tự, có chữ và số. Ghi lại để gửi cho người dùng — sẽ không hiện lại.</p>
                ) : null}
              </div>
            ))}
            {error && !error.field && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
            <SheetFooter className="mt-auto px-0 pb-4">
              <Button type="submit" disabled={pending}>{pending ? "Đang tạo…" : "Tạo tài khoản"}</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}

type RoleOption = { id: string; code: string; name: string; description: string | null }

/** SCR-018 — gán vai trò (API-003). Vai trò lấy từ bảng `roles` (gồm vai trò Admin tự tạo); EMPLOYEE / MANAGER tự có nên không hiện. */
export function UserRolesForm({ userId, initial, isSelf, options }: { userId: string; initial: string[]; isSelf: boolean; options: RoleOption[] }) {
  const [roles, setRoles] = useState<string[]>(initial)
  const [pending, start] = useTransition()
  const dirty = roles.slice().sort().join() !== initial.slice().sort().join()
  return (
    <form
      className="flex flex-wrap items-center gap-x-3 gap-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await setUserRoles({ userId, roleIds: roles })
          if (res.ok) toast.success("Đã lưu vai trò")
          else toast.error(res.error.message)
        })
      }}
    >
      {options.map((r) => (
        <label key={r.id} className="flex items-center gap-1.5 text-sm" title={r.description ?? undefined}>
          <input
            type="checkbox" className="size-4 accent-primary" checked={roles.includes(r.id)} disabled={isSelf || pending}
            onChange={(e) => setRoles((cur) => (e.target.checked ? [...cur, r.id] : cur.filter((x) => x !== r.id)))}
          />
          {r.name}
        </label>
      ))}
      {isSelf ? (
        <span className="text-xs text-muted-foreground">Của bạn — cần Admin khác thay đổi</span>
      ) : (
        <Button type="submit" size="sm" variant="outline" disabled={!dirty || pending}>Lưu</Button>
      )}
    </form>
  )
}

/** FR-055 — Admin khoá / mở tài khoản, đặt lại mật khẩu (API-074, API-075). */
export function AccountActions({ userId, email, disabled }: { userId: string; email: string; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => (setPassword(tempPassword()), setError(null), setOpen(true))}>
        <KeyRound aria-hidden /> Đặt lại mật khẩu
      </Button>
      <Button
        type="button" size="sm" variant={disabled ? "outline" : "ghost"} disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setUserDisabled({ userId, disabled: !disabled })
            if (!r.ok) return void toast.error(r.error.message)
            toast.success(disabled ? `Đã mở khoá ${email}` : `Đã khoá ${email} — phiên đăng nhập của họ hết hiệu lực`)
            router.refresh()
          })
        }
      >
        {disabled ? <LockOpen aria-hidden /> : <Lock aria-hidden />} {disabled ? "Mở khoá" : "Khoá"}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Đặt lại mật khẩu</SheetTitle>
            <SheetDescription>{email} — mọi phiên đăng nhập hiện tại của người này sẽ bị đăng xuất.</SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-3 px-4"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const r = await resetPassword({ userId, password })
                if (!r.ok) return setError(r.error.message)
                toast.success("Đã đặt lại mật khẩu — gửi mật khẩu mới cho người dùng")
                setOpen(false)
              })
            }}
          >
            <Label htmlFor={`rp-${userId}`}>Mật khẩu mới</Label>
            <Input id={`rp-${userId}`} value={password} onChange={(e) => setPassword(e.target.value)} className="h-9 font-mono" autoComplete="off" />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={pending}>Lưu mật khẩu</Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
