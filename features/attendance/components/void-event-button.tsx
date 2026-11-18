"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Undo2 } from "lucide-react"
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
import { voidAttendanceEvent } from "../hr-actions"

/**
 * SCR-016 — HR / Admin gỡ lần chấm nhầm (API-067, BR-006 sửa 18/11/2026). Bắt buộc lý do; gỡ lần vào thì gỡ luôn lần ra
 * của ngày đó để nhân viên chấm lại từ đầu. Không xoá dữ liệu — lần chấm hiện "Đã gỡ / thay thế", nhật ký ghi lý do.
 */
export function VoidEventButton({ eventId, label }: { eventId: string; label: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const isIn = label.startsWith("Chấm vào")

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setOpen(true)} disabled={pending}>
        <Undo2 aria-hidden /> Gỡ
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Gỡ lần chấm {label}?</AlertDialogTitle>
          <AlertDialogDescription>
            {isIn
              ? "Gỡ lần vào sẽ gỡ luôn lần ra của ngày này — nhân viên chấm lại được nếu còn trong giờ chấm, hoặc tạo đơn bù công."
              : "Nhân viên chấm ra lại được nếu còn trong giờ chấm, hoặc tạo đơn bù công."}{" "}
            Điểm đã cộng không bị thu hồi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`void-${eventId}`}>Lý do</Label>
          <Textarea
            id={`void-${eventId}`}
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setError(null)
            }}
            placeholder="VD Bấm chấm ra nhầm lúc 10:05, vẫn làm tới chiều"
            aria-invalid={!!error || undefined}
          />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (!reason.trim()) return setError("Vui lòng nhập lý do")
                const r = await voidAttendanceEvent({ eventId, reason })
                if (!r.ok) return setError(r.error.message)
                toast.success(r.data.voided > 1 ? "Đã gỡ lần vào và lần ra" : "Đã gỡ lần chấm")
                setOpen(false)
                setReason("")
                router.refresh()
              })
            }
          >
            {pending ? "Đang gỡ…" : "Gỡ lần chấm"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
