"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { upsertMonthlyBudget } from "../actions"

/** FR-041 — Admin đặt ngân sách tháng + lựa chọn khi vượt 100% (BR-030, API-053, PER-015). */
export function BudgetForm({ month, budgetVnd, onExceed }: { month: string; budgetVnd: number | null; onExceed: "WARN" | "PAUSE_BOX" }) {
  const router = useRouter()
  const [amount, setAmount] = useState(budgetVnd ? String(budgetVnd) : "")
  const [mode, setMode] = useState(onExceed)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const n = Number(amount || 0)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await upsertMonthlyBudget({ month, budgetVnd: n, onExceed: mode })
          if (r.ok) {
            toast.success("Đã lưu ngân sách tháng")
            router.refresh()
          } else setError(r.error.message)
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="budget">Ngân sách tháng {Number(month.slice(5, 7))}/{month.slice(0, 4)} (đ)</Label>
        <Input
          id="budget"
          inputMode="numeric"
          value={amount ? new Intl.NumberFormat("vi-VN").format(n) : ""}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 11))}
          placeholder="VD 5.000.000"
          aria-invalid={!!error}
          className="tabular-nums"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Khi đã đổi hết 100% ngân sách</legend>
        {(
          [
            ["WARN", "Chỉ cảnh báo", "Hộp điểm vẫn mở như thường"],
            ["PAUSE_BOX", "Tạm dừng hộp điểm tới tháng sau", "Chấm công vẫn bình thường; chuỗi, dư công, hạng không đổi"],
          ] as const
        ).map(([v, label, hint]) => (
          <label key={v} className={cn("flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm", mode === v && "border-primary bg-primary/5")}>
            <input type="radio" name="onExceed" className="mt-0.5 size-4 accent-primary" checked={mode === v} onChange={() => setMode(v)} />
            <span>
              <span className="font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending || n <= 0} className="self-end">
        {pending ? "Đang lưu…" : "Lưu ngân sách"}
      </Button>
    </form>
  )
}
