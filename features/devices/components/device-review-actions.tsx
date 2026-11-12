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
import type { ActionResult } from "@/lib/errors"
import { approveDevice, rejectDevice, revokeDevice } from "../review-actions"

/** AlertDialog có ô lý do (STYLE_DESIGN §5: Từ chối bắt buộc lý do, thu hồi thiết bị). */
function ReasonDialog(props: {
  trigger: string
  title: string
  description: string
  confirm: string
  required: boolean
  onConfirm: (reason: string) => Promise<ActionResult<unknown>>
  success: string
}) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const fieldId = `reason-${props.trigger}-${props.title}`.replace(/\s+/g, "-")

  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) {
          setReason("")
          setError(null)
        }
      }}
    >
      <Button variant="outline" className="h-9" onClick={() => setOpen(true)} disabled={pending}>
        {props.trigger}
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>Lý do{props.required ? "" : " (không bắt buộc)"}</Label>
          <Textarea
            id={fieldId}
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={!!error}
            placeholder={props.required ? "VD: Máy không phải của nhân viên" : "VD: Mất máy"}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => {
              if (props.required && !reason.trim()) return setError("Vui lòng nhập lý do")
              start(async () => {
                const res = await props.onConfirm(reason)
                if (res.ok) {
                  toast.success(props.success)
                  setOpen(false)
                } else setError(res.error.message)
              })
            }}
          >
            {props.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Nút trên dòng thiết bị ở SCR-011 (FR-006). Quyền và BR-001 kiểm ở server. */
export function DeviceReviewActions({ deviceId, status, owner }: { deviceId: string; status: "PENDING" | "ACTIVE"; owner: string }) {
  const [pending, start] = useTransition()

  if (status === "ACTIVE") {
    return (
      <ReasonDialog
        trigger="Thu hồi"
        title={`Thu hồi thiết bị của ${owner}?`}
        description="Thiết bị này sẽ không chấm công được nữa. Nhân viên phải đăng ký lại và chờ duyệt."
        confirm="Thu hồi"
        required={false}
        success="Đã thu hồi thiết bị"
        onConfirm={(note) => revokeDevice({ deviceId, note })}
      />
    )
  }

  return (
    <div className="flex gap-2">
      <Button
        className="h-9"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await approveDevice({ deviceId })
            if (res.ok) toast.success(`Đã duyệt thiết bị của ${owner}`)
            else toast.error(res.error.message)
          })
        }
      >
        <Check aria-hidden /> Duyệt
      </Button>
      <ReasonDialog
        trigger="Từ chối"
        title={`Từ chối thiết bị của ${owner}?`}
        description="Nhân viên sẽ thấy lý do và có thể đăng ký lại."
        confirm="Từ chối"
        required
        success="Đã từ chối thiết bị"
        onConfirm={(note) => rejectDevice({ deviceId, note })}
      />
    </div>
  )
}
