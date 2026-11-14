"use client"

import { useState, useTransition } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteCalendarDay, upsertCalendarDay } from "../actions"
import type { CalendarDayRow } from "../calendar"
import { calendarKindError, formatYmd, isYmd, type CalendarKind } from "../engine/workday"
import { CALENDAR_KIND } from "../labels"

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

const DEFAULT_NAME: Record<CalendarKind, string> = { HOLIDAY: "", COMPENSATORY_OFF: "Nghỉ bù", MAKEUP_WORKDAY: "Làm bù" }

/** SCR-019 — thêm / sửa một ngày trong lịch (FR-012, API-021). Lưu lại cùng ngày là sửa. */
export function CalendarDayForm({ defaultDate }: { defaultDate: string }) {
  const [date, setDate] = useState(defaultDate)
  const [kind, setKind] = useState<CalendarKind>("HOLIDAY")
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  // Báo ngay tại trường khi loại ngày không khớp thứ (server vẫn kiểm lại)
  const hint = isYmd(date) ? calendarKindError(date, kind) : null

  return (
    <form
      className="grid items-end gap-3 md:grid-cols-[1fr_1fr_1.5fr_auto]"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await upsertCalendarDay({ date, kind, name })
          if (!r.ok) return setError(r.error.message)
          toast.success(`Đã lưu ${formatYmd(r.data.date, false)} — ${CALENDAR_KIND[r.data.kind].label}`)
          setName("")
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cal-date">Ngày</Label>
        <Input id="cal-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cal-kind">Loại</Label>
        <select
          id="cal-kind"
          value={kind}
          onChange={(e) => {
            const k = e.target.value as CalendarKind
            setKind(k)
            if (!name || Object.values(DEFAULT_NAME).includes(name)) setName(DEFAULT_NAME[k])
          }}
          className={selectClass}
          aria-invalid={!!hint}
        >
          <option value="HOLIDAY">Ngày lễ (nghỉ)</option>
          <option value="COMPENSATORY_OFF">Nghỉ bù (ngày làm việc được nghỉ)</option>
          <option value="MAKEUP_WORKDAY">Làm bù (Chủ nhật đi làm)</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cal-name">Tên ngày</Label>
        <Input id="cal-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Quốc khánh" maxLength={100} className="h-9" />
      </div>
      <Button type="submit" variant="outline" className="h-9" disabled={pending || !!hint}>
        Lưu
      </Button>
      {(hint || error) && (
        <p role="alert" className="text-sm text-destructive md:col-span-4">
          {hint ?? error}
        </p>
      )}
    </form>
  )
}

export function CalendarDayRowItem({ row }: { row: CalendarDayRow }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const k = CALENDAR_KIND[row.kind]
  const label = formatYmd(row.date)
  return (
    <div className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="w-36 text-sm tabular-nums">{label}</span>
        <Badge variant={k.variant}>{k.label}</Badge>
        <span className="text-sm text-muted-foreground">{row.name}</span>
      </div>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <Button variant="ghost" size="icon" aria-label={`Xoá ${label}`} onClick={() => setOpen(true)} disabled={pending}>
          <Trash2 aria-hidden />
        </Button>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá {label} khỏi lịch?</AlertDialogTitle>
            <AlertDialogDescription>
              {row.kind === "MAKEUP_WORKDAY"
                ? "Ngày này sẽ thành ngày nghỉ cuối tuần, lần chấm hôm đó không còn được tính công."
                : "Ngày này sẽ thành ngày làm việc bình thường — ai không chấm sẽ bị tính Vắng."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteCalendarDay({ date: row.date })
                  if (r.ok) {
                    toast.success(`Đã xoá ${formatYmd(row.date, false)}`)
                    setOpen(false)
                  } else toast.error(r.error.message)
                })
              }
            >
              Xoá
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
