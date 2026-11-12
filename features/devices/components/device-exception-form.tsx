"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { grantDeviceException, revokeDeviceException } from "../review-actions"

const MAX_DAYS = 14

/** SCR-011 — bật ngoại lệ thiết bị (FR-007, BR-018). Có ngoại lệ đang hiệu lực thì bật mới = gia hạn. */
export function DeviceExceptionForm({ users }: { users: { id: string; fullName: string; email: string }[] }) {
  const [userId, setUserId] = useState("")
  const [days, setDays] = useState(String(MAX_DAYS))
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  return (
    <form
      className="grid gap-4 md:grid-cols-[1fr_120px]"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (!userId) return setError("Vui lòng chọn nhân viên")
        if (!reason.trim()) return setError("Vui lòng nhập lý do")
        start(async () => {
          const res = await grantDeviceException({ userId, days: Number(days), reason })
          if (!res.ok) return setError(res.error.message)
          toast.success("Đã bật ngoại lệ thiết bị")
          setUserId("")
          setReason("")
          setDays(String(MAX_DAYS))
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ex-user">Nhân viên</Label>
        <select
          id="ex-user"
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        >
          <option value="">— Chọn nhân viên —</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName} ({u.email})
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ex-days">Số ngày (≤ {MAX_DAYS})</Label>
        <Input id="ex-days" type="number" inputMode="numeric" min={1} max={MAX_DAYS} value={days} onChange={(e) => setDays(e.target.value)} className="h-9 tabular-nums" />
      </div>
      <div className="flex flex-col gap-1.5 md:col-span-2">
        <Label htmlFor="ex-reason">Lý do</Label>
        <Textarea id="ex-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="VD: Điện thoại Android 8 không hỗ trợ Passkey" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive md:col-span-2">
          {error}
        </p>
      )}
      <div className="md:col-span-2">
        <Button type="submit" variant="outline" className="h-9" disabled={pending}>
          Bật ngoại lệ
        </Button>
      </div>
    </form>
  )
}

export function RevokeExceptionButton({ exceptionId, owner }: { exceptionId: string; owner: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      variant="ghost"
      className="h-9 text-destructive"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await revokeDeviceException({ exceptionId })
          if (res.ok) toast.success(`Đã thu hồi ngoại lệ của ${owner}`)
          else toast.error(res.error.message)
        })
      }
    >
      Thu hồi
    </Button>
  )
}
