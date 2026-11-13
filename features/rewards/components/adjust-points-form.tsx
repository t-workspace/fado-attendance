"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { adjustPoints } from "../actions"
import { formatPoints, signedPoints } from "../labels"

/** SCR-016 — HR điều chỉnh điểm tay (FR-019, API-040): lý do bắt buộc, không cho chính mình (BR-001, BR-017). */
export function AdjustPointsForm({ userId, workDate, self }: { userId: string; workDate: string; self: boolean }) {
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (self) return <p className="text-sm text-muted-foreground">Không được tự điều chỉnh điểm cho chính mình — nhờ HR khác thực hiện.</p>

  const n = Number(amount)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        if (!reason.trim()) return setError("Vui lòng nhập lý do điều chỉnh")
        start(async () => {
          const r = await adjustPoints({ userId, amount: n, reason, workDate })
          if (!r.ok) return setError(r.error.message)
          toast.success(`Đã điều chỉnh ${signedPoints(n)} điểm — số dư mới ${formatPoints(r.data.balance)}`)
          setAmount("")
          setReason("")
        })
      }}
    >
      <div className="grid gap-3 md:grid-cols-[10rem_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adj-amount">Số điểm (+ cộng, − trừ)</Label>
          <Input id="adj-amount" type="number" inputMode="numeric" step={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="VD 6 hoặc -6" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adj-reason">Lý do (bắt buộc)</Label>
          <Textarea id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} placeholder="VD Bù điểm hộp do máy chủ lỗi sáng 16/11" />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={pending || !Number.isInteger(n) || n === 0}>
        Điều chỉnh điểm
      </Button>
    </form>
  )
}
