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
import { LEAVE_TYPE_LABEL, OFFDAY_MODE_HINT, OFFDAY_MODE_LABEL, PART_LABEL, REQUEST_KIND_SHORT } from "../labels"

export type FormKind = keyof typeof REQUEST_KIND_SHORT
type Part = keyof typeof PART_LABEL
type LeaveType = keyof typeof LEAVE_TYPE_LABEL
type OffdayMode = keyof typeof OFFDAY_MODE_LABEL

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

function Segmented<T extends string>(props: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={props.label} className="flex flex-wrap rounded-lg border p-0.5">
      {(Object.keys(props.options) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => props.onChange(k)}
          aria-pressed={props.value === k}
          className={cn(
            "min-h-10 flex-1 basis-[30%] rounded-md px-1.5 text-sm font-medium",
            props.value === k ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {props.options[k]}
        </button>
      ))}
    </div>
  )
}

const HINT: Record<FormKind, string> = {
  LEAVE: "",
  WFH: "",
  TRIP: "",
  CORRECTION:
    "Bù công cho ngày quên chấm hoặc chấm lỗi, tạo trong 3 ngày làm việc. Giờ đề nghị trong giờ chấm (05:00–24:00). Ngày bù được tính công (·BC), giữ chuỗi tối đa 2 lần / tháng, không có điểm hộp / dư công.",
  OFFDAY:
    "Đi làm Chủ nhật, ngày lễ hoặc nghỉ bù: tạo đơn trước hoặc sau ngày làm (tối đa 30 ngày) và vẫn chấm vào / ra ở văn phòng như ngày thường. Quản lý duyệt thì ngày đó mới được tính.",
}

/**
 * SCR-008 — tạo đơn: nghỉ phép (FR-033, BR-025), làm việc tại nhà (BR-033) cả ngày / theo buổi, công tác (FR-034, BR-026),
 * bù công (FR-025, BR-022), làm ngày nghỉ (FR-052, BR-038). Kiểm trùng, ngày làm việc, hạn tạo đơn ở server (API-029 → API-031).
 */
export function RequestForm({ today, initialKind, initialDate }: { today: string; initialKind: FormKind; initialDate?: string }) {
  const router = useRouter()
  const [kind, setKind] = useState<FormKind>(initialKind)
  const [part, setPart] = useState<Part>("FULL")
  const [from, setFrom] = useState(initialDate ?? today)
  const [to, setTo] = useState(initialDate ?? today)
  const [leaveType, setLeaveType] = useState<LeaveType>("ANNUAL")
  const [mode, setMode] = useState<OffdayMode>("OVERTIME")
  const [reason, setReason] = useState("")
  const [destination, setDestination] = useState("")
  const [inTime, setInTime] = useState("")
  const [outTime, setOutTime] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const idempotencyKey = useMemo(() => crypto.randomUUID(), [])

  const halfDay = (kind === "LEAVE" || kind === "WFH") && part !== "FULL"
  const single = halfDay || kind === "CORRECTION" || kind === "OFFDAY"

  function changeKind(k: FormKind) {
    setKind(k)
    setError(null)
    if (k === "WFH" && from < today) setFrom(today)
    if (k === "CORRECTION" && from > today) setFrom(today)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const toDate = single ? from : to
    if (toDate < from) return setError("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu")
    if (kind === "TRIP" && !destination.trim()) return setError("Vui lòng nhập nơi đến")
    if (!reason.trim()) return setError(kind === "TRIP" ? "Vui lòng nhập mục đích công tác" : "Vui lòng nhập lý do")
    if (kind === "CORRECTION" && !inTime && !outTime) return setError("Nhập ít nhất giờ vào hoặc giờ ra")
    const key = `${idempotencyKey}:${kind}:${from}:${toDate}`
    const input =
      kind === "OFFDAY"
        ? { kind, workDate: from, mode, reason, idempotencyKey: `${key}:${mode}` }
        : kind === "CORRECTION"
        ? { kind, workDate: from, inTime: inTime || null, outTime: outTime || null, reason, idempotencyKey: `${key}:${inTime}:${outTime}` }
        : kind === "TRIP"
          ? { kind, fromDate: from, toDate, destination, purpose: reason, idempotencyKey: key }
          : { kind, fromDate: from, toDate, part, reason, idempotencyKey: `${key}:${part}`, ...(kind === "LEAVE" ? { leaveType } : {}) }
    start(async () => {
      const res = await submitRequest(input)
      if (res.ok) {
        toast.success("Đã gửi đơn — chờ quản lý duyệt")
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
            <Segmented label="Loại đơn" value={kind} options={REQUEST_KIND_SHORT} onChange={changeKind} />
          </div>

          {(kind === "LEAVE" || kind === "WFH") && (
            <div className="flex flex-col gap-1.5">
              <Label>Thời gian</Label>
              <Segmented label="Thời gian" value={part} options={PART_LABEL} onChange={setPart} />
              {halfDay && <p className="text-xs text-muted-foreground">Buổi sáng tính trước 12:00, buổi chiều từ 12:00. Đơn theo buổi chỉ chọn một ngày.</p>}
            </div>
          )}

          <div className={cn("grid gap-3", single ? "grid-cols-1" : "grid-cols-2")}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-from">{kind === "CORRECTION" ? "Ngày cần bù" : kind === "OFFDAY" ? "Ngày nghỉ đi làm" : single ? "Ngày" : "Từ ngày"}</Label>
              <Input
                id="req-from" type="date" required value={from} className="h-11"
                min={kind === "WFH" ? today : undefined} max={kind === "CORRECTION" ? today : undefined}
                onChange={(e) => {
                  setFrom(e.target.value)
                  if (to < e.target.value) setTo(e.target.value)
                }}
              />
            </div>
            {!single && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-to">Đến ngày</Label>
                <Input id="req-to" type="date" required value={to} min={from} className="h-11" onChange={(e) => setTo(e.target.value)} />
              </div>
            )}
          </div>

          {kind === "CORRECTION" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-in">Giờ vào</Label>
                <Input id="req-in" type="time" min="05:00" max="23:59" value={inTime} className="h-11" onChange={(e) => setInTime(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-out">Giờ ra</Label>
                <Input id="req-out" type="time" min="05:00" max="23:59" value={outTime} className="h-11" onChange={(e) => setOutTime(e.target.value)} />
              </div>
              <p className="col-span-2 text-xs text-muted-foreground">Chỉ nhập giờ bị thiếu / sai — để trống giờ đã chấm đúng.</p>
            </div>
          )}

          {kind === "OFFDAY" && (
            <div className="flex flex-col gap-1.5">
              <Label>Cách tính</Label>
              <Segmented label="Cách tính" value={mode} options={OFFDAY_MODE_LABEL} onChange={setMode} />
              <p className="text-xs text-muted-foreground">{OFFDAY_MODE_HINT[mode]} Ngày lễ / nghỉ bù chỉ chọn Tăng ca.</p>
            </div>
          )}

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

          {kind === "TRIP" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-dest">Nơi đến</Label>
              <Input id="req-dest" value={destination} maxLength={200} className="h-11" onChange={(e) => setDestination(e.target.value)} placeholder="VD: Văn phòng khách hàng ở Đà Nẵng" />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="req-reason">{kind === "TRIP" ? "Mục đích" : "Lý do"}</Label>
            <Textarea
              id="req-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} aria-invalid={!!error}
              placeholder={{ LEAVE: "VD: Việc gia đình", WFH: "VD: Chờ thợ sửa điện ở nhà", TRIP: "VD: Triển khai hệ thống cho khách", CORRECTION: "VD: Quên chấm ra", OFFDAY: "VD: Trực kiểm kê kho cuối tháng" }[kind]}
            />
          </div>

          {HINT[kind] && <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">{HINT[kind]}</p>}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="h-11" disabled={pending}>
            {pending ? "Đang gửi…" : "Gửi đơn"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
