"use client"

import { useState, useTransition } from "react"
import { Check } from "lucide-react"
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
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cancelRequest, reviewRequest } from "../actions"

type Kind = "LEAVE" | "WFH" | "TRIP" | "CORRECTION" | "OFFDAY"

/** SCR-008 — người tạo hủy đơn đang chờ (API-032). */
export function CancelRequestButton({ kind, id }: { kind: Kind; id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      variant="outline"
      className="h-9"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await cancelRequest({ kind, id })
          if (res.ok) toast.success("Đã hủy đơn")
          else toast.error(res.error.message)
        })
      }
    >
      Hủy đơn
    </Button>
  )
}

/** SCR-012 — quản lý trực tiếp duyệt / từ chối ngay trên dòng (API-033, BR-034). Từ chối bắt buộc lý do (BR-027); đơn của chính mình khoá nút (BR-001). */
export function ReviewRequestActions({ kind, id, owner, isMine }: { kind: Kind; id: string; owner: string; isMine: boolean }) {
  const [pending, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const fieldId = `reject-${id}`

  return (
    <div className="flex gap-2">
      <Button
        className="h-9"
        disabled={pending || isMine}
        title={isMine ? "Đơn của bạn — cần người khác duyệt" : undefined}
        onClick={() =>
          start(async () => {
            const res = await reviewRequest({ kind, id, decision: "APPROVE" })
            if (res.ok) toast.success(`Đã duyệt đơn của ${owner}`)
            else toast.error(res.error.message)
          })
        }
      >
        <Check aria-hidden /> Duyệt
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) {
            setNote("")
            setError(null)
          }
        }}
      >
        <Button variant="outline" className="h-9" disabled={pending || isMine} onClick={() => setOpen(true)}>
          Từ chối
        </Button>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Từ chối đơn của {owner}?</AlertDialogTitle>
            <AlertDialogDescription>Nhân viên sẽ thấy lý do trong mục Đơn của tôi.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId}>Lý do</Label>
            <Textarea id={fieldId} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} aria-invalid={!!error} placeholder="VD: Trùng lịch họp với khách" />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                if (!note.trim()) return setError("Vui lòng nhập lý do")
                start(async () => {
                  const res = await reviewRequest({ kind, id, decision: "REJECT", note })
                  if (res.ok) {
                    toast.success("Đã từ chối đơn")
                    setOpen(false)
                  } else setError(res.error.message)
                })
              }}
            >
              Từ chối
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
