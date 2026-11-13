"use client"

import { useState, useTransition } from "react"
import { Eye, Loader2 } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { formatYmd } from "@/features/attendance/engine/workday"
import { publishPolicy } from "../actions"
import type { PolicyView } from "../policy"
import { PolicyContent } from "./policy-content"

/** Mẫu gợi ý cho HR — thay bằng nội dung thật (O-06). */
const TEMPLATE = `# Nội quy chấm công

- Chấm vào và chấm ra bằng điện thoại đã đăng ký, khi đang dùng Wi-Fi văn phòng.
- Không nhờ người khác chấm hộ, không chấm hộ người khác.
- Quên chấm hoặc chấm sai: tạo đơn bù công trong ngày.

# Điều khoản dữ liệu

- Ứng dụng lưu: giờ chấm, địa chỉ IP mạng, ảnh selfie lúc chấm vào (nếu có).
- Chỉ HR xem ảnh selfie; ảnh tự xóa sau **60 ngày**.
- Vân tay / FaceID không rời điện thoại của bạn.`

/**
 * SCR-019 — Admin ban hành nội quy & điều khoản dữ liệu (FR-024, PER-015). Mỗi lần lưu là một phiên bản mới (không sửa
 * phiên bản cũ); khi phiên bản mới có hiệu lực, mọi người phải đồng ý lại trước khi chấm (BR-021).
 */
export function PolicyManager({
  current,
  upcoming,
  accepted,
  staff,
  today,
}: {
  current: PolicyView | null
  upcoming: PolicyView[]
  accepted: number
  staff: number
  today: string
}) {
  const [contentMd, setContentMd] = useState(current?.contentMd ?? TEMPLATE)
  const [effectiveFrom, setEffectiveFrom] = useState(today)
  const [preview, setPreview] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const publish = () =>
    start(async () => {
      setError(null)
      const r = await publishPolicy({ contentMd, effectiveFrom })
      setConfirm(false)
      if (!r.ok) return setError(r.error.message)
      toast.success(`Đã ban hành nội quy phiên bản ${r.data.version}`)
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {current ? (
          <>
            <Badge variant="success">Đang hiệu lực: phiên bản {current.version}</Badge>
            <span className="text-muted-foreground">
              từ {formatYmd(current.effectiveFrom, false)} · {accepted}/{staff} người đã đồng ý
            </span>
          </>
        ) : (
          <Badge variant="secondary">Chưa ban hành — nhân viên chưa bị yêu cầu đồng ý</Badge>
        )}
        {upcoming.map((u) => (
          <Badge key={u.id} variant="info">
            Phiên bản {u.version} hiệu lực từ {formatYmd(u.effectiveFrom, false)}
          </Badge>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="policy-content">Nội dung (tiêu đề #, danh sách -, chữ đậm **...**)</Label>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>
            <Eye aria-hidden /> {preview ? "Sửa" : "Xem trước"}
          </Button>
        </div>
        {preview ? (
          <div className="rounded-lg border p-4">
            <PolicyContent contentMd={contentMd} />
          </div>
        ) : (
          <Textarea id="policy-content" rows={14} value={contentMd} onChange={(e) => setContentMd(e.target.value)} className="font-mono text-sm" />
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="policy-from">Hiệu lực từ</Label>
          <Input id="policy-from" type="date" min={today} value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="w-44" />
        </div>
        <Button type="button" onClick={() => setConfirm(true)} disabled={pending || !contentMd.trim()}>
          Ban hành phiên bản mới
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ban hành nội quy từ {effectiveFrom ? formatYmd(effectiveFrom, false) : "—"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Từ ngày hiệu lực, mọi nhân viên phải đọc và bấm đồng ý trước khi chấm công. Phiên bản đã ban hành không sửa được —
              muốn đổi thì ban hành phiên bản mới.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Huỷ</AlertDialogCancel>
            <Button onClick={publish} disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden />} Ban hành
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
