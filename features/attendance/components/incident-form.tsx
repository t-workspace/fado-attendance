"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { createIncident, markErrorReportHandled } from "../hr-actions"

type Person = { id: string; fullName: string }

/**
 * SCR-014 — khai báo sự cố → chọn người → bù hàng loạt (UC-012, FR-028, BR-024). Lỗi hiện ngay tại trường (AC-095).
 * Mặc định bù vào 08:30 / ra 17:30 (A.14); để trống một giờ = không bù chiều đó.
 */
export function IncidentForm({ today, people }: { today: string; people: Person[] }) {
  const router = useRouter()
  const [date, setDate] = useState(today)
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [scope, setScope] = useState<"ALL" | "LIST">("ALL")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [inTime, setInTime] = useState("08:30")
  const [outTime, setOutTime] = useState("")
  const [description, setDescription] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  const fieldError = (f: string) => errors[f] && <p className="text-xs text-destructive">{errors[f]}</p>
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!startTime) errs.startTime = "Vui lòng nhập giờ bắt đầu"
    if (!endTime) errs.endTime = "Vui lòng nhập giờ kết thúc"
    if (!description.trim()) errs.description = "Vui lòng mô tả sự cố"
    if (scope === "LIST" && selected.size === 0) errs.userIds = "Chọn ít nhất một người bị ảnh hưởng"
    setErrors(errs)
    if (Object.keys(errs).length) return
    start(async () => {
      const res = await createIncident({
        date, startTime, endTime, scope, userIds: scope === "LIST" ? [...selected] : undefined, inTime, outTime, description,
      })
      if (res.ok) {
        toast.success(`Đã khai báo sự cố — bù công cho ${res.data.affected} người`)
        setStartTime("")
        setEndTime("")
        setDescription("")
        setSelected(new Set())
        router.refresh()
      } else setErrors({ [res.field ?? "form"]: res.error.message })
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="inc-date">Ngày</Label>
          <Input id="inc-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="h-11" aria-invalid={!!errors.date} />
          {fieldError("date")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="inc-start">Từ giờ</Label>
          <Input id="inc-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-11" aria-invalid={!!errors.startTime} />
          {fieldError("startTime")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="inc-end">Đến giờ</Label>
          <Input id="inc-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-11" aria-invalid={!!errors.endTime} />
          {fieldError("endTime")}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="inc-desc">Mô tả</Label>
        <Textarea id="inc-desc" value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} placeholder="VD: Wi-Fi văn phòng mất kết nối, không ai chấm được" aria-invalid={!!errors.description} />
        {fieldError("description")}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Người bị ảnh hưởng</legend>
        <div role="group" className="grid grid-cols-2 rounded-lg border p-0.5">
          {(["ALL", "LIST"] as const).map((s) => (
            <button
              key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)}
              className={cn("min-h-10 rounded-md px-2 text-sm font-medium", scope === s ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
            >
              {s === "ALL" ? "Toàn công ty" : "Chọn danh sách"}
            </button>
          ))}
        </div>
        {scope === "ALL" ? (
          <p className="text-xs text-muted-foreground">Bù cho mọi người phải chấm công chưa có giờ vào (hoặc vào muộn hơn giờ bù) trong ngày đó.</p>
        ) : (
          <div className="max-h-56 overflow-y-auto rounded-lg border p-2">
            {people.map((p) => (
              <label key={p.id} className="flex min-h-10 items-center gap-2 rounded px-1 text-sm hover:bg-muted">
                <input type="checkbox" className="size-4 accent-primary" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                {p.fullName}
              </label>
            ))}
          </div>
        )}
        {scope === "LIST" && <p className="text-xs text-muted-foreground">Đã chọn {selected.size} người.</p>}
        {fieldError("userIds")}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="inc-in">Bù giờ vào</Label>
          <Input id="inc-in" type="time" min="07:30" max="20:00" value={inTime} onChange={(e) => setInTime(e.target.value)} className="h-11" aria-invalid={!!errors.inTime} />
          {fieldError("inTime")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="inc-out">Bù giờ ra</Label>
          <Input id="inc-out" type="time" min="07:30" max="20:00" value={outTime} onChange={(e) => setOutTime(e.target.value)} className="h-11" aria-invalid={!!errors.outTime} />
          {fieldError("outTime")}
        </div>
        <p className="col-span-2 text-xs text-muted-foreground">
          Mặc định 08:30 / 17:30. Để trống giờ ra nếu mọi người vẫn tự chấm ra được. Ngày bù ghi ·SC: giữ chuỗi 🔥, không tính hạn mức bù công, không có hộp quà.
        </p>
      </div>

      {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => setOutTime(outTime ? "" : "17:30")}>
          {outTime ? "Không bù giờ ra" : "Bù cả giờ ra 17:30"}
        </Button>
        <Button type="submit" className="h-11 flex-1" disabled={pending}>
          {pending ? "Đang lưu…" : "Khai báo & bù công"}
        </Button>
      </div>
    </form>
  )
}

/** Đánh dấu báo lỗi đã xử lý (API-028). */
export function HandleReportButton({ id }: { id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      size="sm" variant="outline" disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await markErrorReportHandled({ id })
          if (res.ok) toast.success("Đã đánh dấu xử lý")
          else toast.error(res.error.message)
        })
      }
    >
      Đã xử lý
    </Button>
  )
}
