"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatHm, parseHm, suggestedLateLimit, workRulesError, type WorkRules } from "../engine/work-minutes"
import { deleteWorkSchedule, saveWorkSchedule } from "../hr-actions"
import { WorkDayTimeline } from "./work-day-timeline"

type Field = keyof WorkRules
const FIELDS: { key: Field; label: string; hint: string }[] = [
  { key: "checkOpen", label: "Mở chấm", hint: "Trước giờ này không chấm được; giờ làm tính từ đây" },
  { key: "workStart", label: "Giờ vào", hint: "Vào đến hết phút này là Đúng giờ" },
  { key: "lateLimit", label: "Hạn vào muộn", hint: "Vào sau giờ này mất buổi sáng — tối đa ½ công" },
  { key: "lunchStart", label: "Nghỉ trưa từ", hint: "" },
  { key: "lunchEnd", label: "Nghỉ trưa đến", hint: "" },
  { key: "workEnd", label: "Giờ về", hint: "Giờ vào → giờ về trừ nghỉ trưa = 8 tiếng" },
  { key: "checkClose", label: "Đóng chấm", hint: "Sau giờ này không chấm được; giờ làm tính tới đây" },
]

/**
 * SCR-023 — HR đặt giờ làm việc (M12-02): khung chấm, giờ vào / về, hạn vào muộn, nghỉ trưa; áp dụng từ một ngày (hôm nay
 * trở đi). Xem trước dải giờ ngay khi sửa; kiểm cùng quy tắc với server (`workRulesError`), lỗi hiện tại ô.
 */
export function WorkScheduleForm({ current, today }: { current: WorkRules; today: string }) {
  const router = useRouter()
  const [values, setValues] = useState<Record<Field, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, formatHm(current[f.key])])) as Record<Field, string>,
  )
  const [effectiveFrom, setEffectiveFrom] = useState(today)
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  const rules = useMemo(() => {
    const r = Object.fromEntries(FIELDS.map((f) => [f.key, parseHm(values[f.key])])) as Record<Field, number | null>
    return Object.values(r).every((v) => v !== null) ? (r as WorkRules) : null
  }, [values])
  const liveError = rules ? workRulesError(rules) : null
  const suggestion = rules ? formatHm(suggestedLateLimit(rules)) : null

  function set(key: Field, v: string) {
    setValues((s) => ({ ...s, [key]: v }))
    setErrors((e) => ({ ...e, [key]: "" }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!rules) return setErrors({ form: "Vui lòng nhập đủ các mốc giờ" })
    if (liveError) return setErrors({ [liveError.field]: liveError.message })
    start(async () => {
      const res = await saveWorkSchedule({ ...values, effectiveFrom, note })
      if (res.ok) {
        toast.success(`Đã lưu giờ làm việc — áp dụng từ ${effectiveFrom.split("-").reverse().join("/")}`)
        setNote("")
        router.refresh()
      } else setErrors({ [res.field || "form"]: res.error.message })
    })
  }

  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1.5">
            <Label htmlFor={`ws-${f.key}`}>{f.label}</Label>
            <Input
              id={`ws-${f.key}`}
              type="time"
              step={300}
              value={values[f.key]}
              onChange={(e) => set(f.key, e.target.value)}
              aria-invalid={!!errors[f.key] || liveError?.field === f.key}
              className="tabular-nums"
            />
            {f.key === "lateLimit" && suggestion && values.lateLimit !== suggestion ? (
              <p className="text-xs text-muted-foreground">
                Nửa buổi sáng là {suggestion} —{" "}
                <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => set("lateLimit", suggestion)}>
                  dùng giờ này
                </button>
              </p>
            ) : (
              f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>
            )}
            {err(f.key)}
          </div>
        ))}
      </div>

      <div className="rounded-xl border p-4">
        <p className="mb-3 text-sm font-medium">Xem trước một ngày công</p>
        {rules && !liveError ? (
          <WorkDayTimeline rules={rules} />
        ) : (
          <p className="text-sm text-destructive">{liveError?.message ?? "Nhập đủ các mốc giờ để xem trước"}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ws-from">Áp dụng từ ngày</Label>
          <Input id="ws-from" type="date" min={today} value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} aria-invalid={!!errors.effectiveFrom} />
          <p className="text-xs text-muted-foreground">Ngày đã qua giữ giờ cũ — công không bị tính lại.</p>
          {err("effectiveFrom")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ws-note">Ghi chú (không bắt buộc)</Label>
          <Textarea id="ws-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD Giờ mùa hè theo thông báo số 12" />
          {err("note")}
        </div>
      </div>

      {err("form")}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || !!liveError || !rules}>
          {pending ? "Đang lưu…" : "Lưu giờ làm việc"}
        </Button>
      </div>
    </form>
  )
}

/** Xoá bộ giờ chưa tới ngày áp dụng. */
export function DeleteScheduleButton({ id }: { id: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await deleteWorkSchedule({ id })
          if (res.ok) {
            toast.success("Đã xoá bộ giờ chưa áp dụng")
            router.refresh()
          } else toast.error(res.error.message)
        })
      }
    >
      {pending ? "Đang xoá…" : "Xoá"}
    </Button>
  )
}
