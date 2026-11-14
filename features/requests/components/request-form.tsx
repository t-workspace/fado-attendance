"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { submitRequest } from "../actions"
import { LEAVE_TYPE_LABEL, PART_LABEL, REQUEST_KIND_LABEL } from "../labels"

type Kind = keyof typeof REQUEST_KIND_LABEL
type Part = keyof typeof PART_LABEL
type LeaveType = keyof typeof LEAVE_TYPE_LABEL

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

function Segmented<T extends string>(props: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={props.label} className="grid auto-cols-fr grid-flow-col rounded-lg border p-0.5">
      {(Object.keys(props.options) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => props.onChange(k)}
          aria-pressed={props.value === k}
          className={cn(
            "min-h-10 rounded-md px-2 text-sm font-medium",
            props.value === k ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {props.options[k]}
        </button>
      ))}
    </div>
  )
}

/**
 * SCR-008 — tạo đơn nghỉ phép (FR-033, BR-025) hoặc làm việc tại nhà (BR-033): cả ngày (nhiều ngày) hoặc một buổi.
 * Kiểm trùng, ngày làm việc, hạn tạo đơn ở server (API-030).
 */
export function RequestForm({ today, initialKind }: { today: string; initialKind: Kind }) {
  const router = useRouter()
  const [kind, setKind] = useState<Kind>(initialKind)
  const [part, setPart] = useState<Part>("FULL")
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [leaveType, setLeaveType] = useState<LeaveType>("ANNUAL")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const idempotencyKey = useMemo(() => crypto.randomUUID(), [])

  const single = part !== "FULL"
  const minDate = kind === "WFH" ? today : undefined

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!reason.trim()) return setError("Vui lòng nhập lý do")
    const toDate = single ? from : to
    if (toDate < from) return setError("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu")
    start(async () => {
      const res = await submitRequest({
        kind, fromDate: from, toDate, part, reason, idempotencyKey: `${idempotencyKey}:${kind}:${from}:${toDate}:${part}`,
        ...(kind === "LEAVE" ? { leaveType } : {}),
      })
      if (res.ok) {
        toast.success("Đã gửi đơn — chờ HR duyệt")
        router.push("/requests")
      } else setError(res.error.message)
    })
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Loại đơn</Label>
            <Segmented label="Loại đơn" value={kind} options={REQUEST_KIND_LABEL} onChange={(k) => {
              setKind(k)
              if (k === "WFH" && from < today) setFrom(today)
            }} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Thời gian</Label>
            <Segmented label="Thời gian" value={part} options={PART_LABEL} onChange={setPart} />
            {single && <p className="text-xs text-muted-foreground">Buổi sáng tính trước 12:00, buổi chiều từ 12:00. Đơn theo buổi chỉ chọn một ngày.</p>}
          </div>

          <div className={cn("grid gap-3", single ? "grid-cols-1" : "grid-cols-2")}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-from">{single ? "Ngày" : "Từ ngày"}</Label>
              <Input id="req-from" type="date" required value={from} min={minDate} className="h-11"
                onChange={(e) => {
                  setFrom(e.target.value)
                  if (to < e.target.value) setTo(e.target.value)
                }} />
            </div>
            {!single && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-to">Đến ngày</Label>
                <Input id="req-to" type="date" required value={to} min={from} className="h-11" onChange={(e) => setTo(e.target.value)} />
              </div>
            )}
          </div>

          {kind === "LEAVE" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-type">Loại phép</Label>
              <select id="req-type" value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)} className={selectClass}>
                {(Object.keys(LEAVE_TYPE_LABEL) as LeaveType[]).map((t) => (
                  <option key={t} value={t}>{LEAVE_TYPE_LABEL[t]}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-reason">Lý do</Label>
            <Textarea id="req-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} aria-invalid={!!error}
              placeholder={kind === "WFH" ? "VD: Chờ thợ sửa điện ở nhà" : "VD: Việc gia đình"} />
          </div>

          {kind === "WFH" && (
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              Sau khi HR duyệt, buổi làm việc tại nhà chấm vào / ra bằng điện thoại như thường (vân tay / FaceID, selfie) mà không cần Wi-Fi văn phòng.
              Ngày WFH vẫn có hộp quà; chuỗi 🔥 được giữ nhưng không cộng.
            </p>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="h-11" disabled={pending}>
            {pending ? "Đang gửi…" : "Gửi đơn"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
