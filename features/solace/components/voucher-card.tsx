"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CircleCheck, Clock, TicketX } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cancelRedemption, createRedemption } from "../actions"
import type { Voucher } from "../redemptions"

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
}

/**
 * SCR-010 — phiếu đổi quà (FR-040): mã QR lớn + mã 6 số, đếm ngược 15 phút, Huỷ phiếu; hết hạn → "Tạo lại"; quầy xác
 * nhận → "Đã giao" (trang tự làm mới mỗi 4 giây khi còn phiếu đang giữ).
 */
export function VoucherCard({ voucher, canRedo = true }: { voucher: Voucher; canRedo?: boolean }) {
  const router = useRouter()
  const [now, setNow] = useState(() => Date.now())
  const [pending, start] = useTransition()
  const left = new Date(voucher.expiresAt).getTime() - now
  const held = voucher.status === "HELD" && left > 0

  useEffect(() => {
    if (voucher.status !== "HELD") return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    const poll = setInterval(() => router.refresh(), 4000) // quầy xác nhận → thấy "Đã giao"
    return () => {
      clearInterval(tick)
      clearInterval(poll)
    }
  }, [voucher.status, router])

  if (held) {
    return (
      <Card className="border-reward/40">
        <CardContent className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted-foreground">Đưa mã này cho quầy Solace</p>
          <p className="text-lg font-bold">{voucher.itemName}</p>
          {voucher.qrSvg && (
            <div
              className="w-full max-w-[260px] rounded-xl bg-white p-3 [&_svg]:h-auto [&_svg]:w-full"
              role="img"
              aria-label={`Mã QR phiếu ${voucher.itemName}`}
              dangerouslySetInnerHTML={{ __html: voucher.qrSvg }}
            />
          )}
          <p className="font-mono text-3xl font-bold tracking-[0.3em] tabular-nums" aria-label={`Mã phiếu ${voucher.shortCode.split("").join(" ")}`}>
            {voucher.shortCode}
          </p>
          <div className="flex items-center gap-2 text-sm">
            <Badge variant="reward">Đang giữ {voucher.points} điểm</Badge>
            <span className="flex items-center gap-1 font-semibold tabular-nums" aria-live="off">
              <Clock className="size-4" aria-hidden /> Còn {mmss(left)}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await cancelRedemption({ id: voucher.id })
                if (r.ok) toast.success(`Đã huỷ phiếu — ${voucher.points} điểm đã trở lại`)
                else toast.error(r.error.message)
                router.refresh()
              })
            }
          >
            Huỷ phiếu
          </Button>
        </CardContent>
      </Card>
    )
  }

  const delivered = voucher.status === "DELIVERED"
  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <span className={delivered ? "text-success" : "text-muted-foreground"}>
          {delivered ? <CircleCheck className="size-6" aria-hidden /> : <TicketX className="size-6" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{voucher.itemName}</p>
          <p className="text-sm text-muted-foreground">
            {delivered ? `Đã giao · trừ ${voucher.points} điểm` : voucher.status === "CANCELLED" ? "Đã huỷ · điểm đã trả lại" : "Hết hạn · điểm đã trả lại"}
          </p>
        </div>
        {!delivered && canRedo && (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await createRedemption({ itemId: voucher.itemId, idempotencyKey: crypto.randomUUID() })
                if (!r.ok) toast.error(r.error.message)
                router.refresh()
              })
            }
          >
            Tạo lại
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
