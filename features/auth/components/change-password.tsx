"use client"

import { useState, useTransition } from "react"
import { ChevronRight, KeyRound } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { changePassword } from "../actions"

/** SCR-009 — đổi mật khẩu (API-071, Phase demo): phiên trên máy này giữ nguyên, các thiết bị khác phải đăng nhập lại. */
export function ChangePasswordRow() {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState({ current: "", next: "", confirm: "" })
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <>
      <button type="button" onClick={() => (setV({ current: "", next: "", confirm: "" }), setError(null), setOpen(true))} className="flex w-full items-center gap-3 py-3 text-left">
        <KeyRound className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">Đổi mật khẩu</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>Đổi mật khẩu</SheetTitle>
            <SheetDescription>Tối thiểu 8 ký tự, có chữ và số. Thiết bị khác đang đăng nhập sẽ phải đăng nhập lại.</SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-3 px-4 pb-6"
            onSubmit={(e) => {
              e.preventDefault()
              if (v.next !== v.confirm) return setError("Mật khẩu nhập lại không khớp")
              setError(null)
              start(async () => {
                const r = await changePassword({ current: v.current, next: v.next })
                if (!r.ok) return setError(r.error.message)
                toast.success("Đã đổi mật khẩu")
                setOpen(false)
              })
            }}
          >
            {([
              ["current", "Mật khẩu hiện tại", "current-password"],
              ["next", "Mật khẩu mới", "new-password"],
              ["confirm", "Nhập lại mật khẩu mới", "new-password"],
            ] as const).map(([k, label, ac]) => (
              <div key={k} className="flex flex-col gap-1.5">
                <Label htmlFor={`pw-${k}`}>{label}</Label>
                <Input id={`pw-${k}`} type="password" autoComplete={ac} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="h-11 text-base" required />
              </div>
            ))}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="h-11" disabled={pending}>{pending ? "Đang lưu…" : "Lưu mật khẩu mới"}</Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}
