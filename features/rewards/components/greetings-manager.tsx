"use client"

import { useState, useTransition } from "react"
import { Pencil, Trash2 } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { deleteGreeting, upsertGreeting } from "../actions"
import type { GreetingKindValue } from "../engine/greeting"
import type { GreetingRow } from "../greetings"

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

export const GREETING_KIND_LABEL: Record<GreetingKindValue, string> = { MORNING: "Chào buổi sáng (chấm vào)", GOODBYE: "Tạm biệt (chấm ra)" }

/** SCR-019 — thêm / sửa câu chúc (FR-013, API-038). */
function GreetingForm({ row, onDone }: { row?: GreetingRow; onDone?: () => void }) {
  const [kind, setKind] = useState<GreetingKindValue>(row?.kind ?? "MORNING")
  const [text, setText] = useState(row?.text ?? "")
  const [active, setActive] = useState(row?.active ?? true)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const id = row?.id ?? "new"

  return (
    <form
      className="grid items-end gap-3 md:grid-cols-[1fr_2.5fr_auto_auto]"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await upsertGreeting({ id: row?.id, kind, text, active })
          if (!r.ok) return setError(r.error.message)
          toast.success("Đã lưu câu chúc")
          if (!row) setText("")
          onDone?.()
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`g-kind-${id}`}>Loại</Label>
        <select id={`g-kind-${id}`} value={kind} onChange={(e) => setKind(e.target.value as GreetingKindValue)} className={selectClass}>
          <option value="MORNING">{GREETING_KIND_LABEL.MORNING}</option>
          <option value="GOODBYE">{GREETING_KIND_LABEL.GOODBYE}</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`g-text-${id}`}>Câu chúc</Label>
        <Textarea
          id={`g-text-${id}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={1}
          maxLength={200}
          placeholder="Chào {ten}! Chúc bạn một ngày thật vui ☀️"
          required
        />
      </div>
      <label className="flex h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-primary" /> Đang dùng
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="outline" className="h-9" disabled={pending}>
          Lưu
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" className="h-9" onClick={onDone} disabled={pending}>
            Hủy
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive md:col-span-4">
          {error}
        </p>
      )}
    </form>
  )
}

function GreetingItem({ row }: { row: GreetingRow }) {
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  if (editing) return <div className="py-2 first:pt-0 last:pb-0"><GreetingForm row={row} onDone={() => setEditing(false)} /></div>
  return (
    <div className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-sm">{row.text}</span>
        {!row.active && <Badge variant="secondary">Tạm tắt</Badge>}
      </div>
      <div className="flex shrink-0">
        <Button variant="ghost" size="icon" aria-label="Sửa câu chúc" onClick={() => setEditing(true)} disabled={pending}>
          <Pencil aria-hidden />
        </Button>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <Button variant="ghost" size="icon" aria-label="Xoá câu chúc" onClick={() => setOpen(true)} disabled={pending}>
            <Trash2 aria-hidden />
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xoá câu chúc này?</AlertDialogTitle>
              <AlertDialogDescription>
                “{row.text}” sẽ không còn hiện khi chấm công. Nếu kho trống, hệ thống dùng câu mặc định.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteGreeting({ id: row.id })
                    if (r.ok) {
                      toast.success("Đã xoá câu chúc")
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
    </div>
  )
}

/** SCR-019 — kho lời chúc (FR-013): thêm, sửa, tạm tắt, xoá (API-038, API-039). */
export function GreetingsManager({ rows }: { rows: GreetingRow[] }) {
  return (
    <div className="flex flex-col gap-4">
      <GreetingForm />
      {(["MORNING", "GOODBYE"] as const).map((kind) => {
        const list = rows.filter((r) => r.kind === kind)
        return (
          <div key={kind} className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              {GREETING_KIND_LABEL[kind]} · {list.filter((r) => r.active).length} câu đang dùng
            </p>
            {list.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có câu nào — hệ thống dùng câu mặc định.</p>
            ) : (
              <div className="flex flex-col divide-y rounded-lg border p-3">
                {list.map((r) => (
                  <GreetingItem key={r.id} row={r} />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
