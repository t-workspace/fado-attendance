"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CircleCheck, CircleX, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { confirmTicket, rejectTicket } from "../actions"
import type { TicketView } from "../tickets"
import { formatVnd } from "../engine"
import { TICKET_STATUS } from "./ticket-ui"

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })

type Step = "idle" | "confirm" | "reject"

/** Một Ticket cho Solace: người đổi, món × số lượng, điểm; Chờ xác nhận có hai nút — Xác nhận đã giao hàng (hỏi lại) / Từ chối (nhập lý do). */
function TicketRow({ ticket }: { ticket: TicketView }) {
  const router = useRouter()
  const [step, setStep] = useState<Step>("idle")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const s = TICKET_STATUS[ticket.status]

  const confirm = () =>
    start(async () => {
      const r = await confirmTicket({ id: ticket.id })
      if (r.ok) toast.success(`Đã xác nhận ${ticket.code} — trừ ${ticket.totalPoints} điểm của ${ticket.person}`)
      else toast.error(r.error.message)
      setStep("idle")
      router.refresh()
    })

  const reject = () =>
    start(async () => {
      setError(null)
      const r = await rejectTicket({ id: ticket.id, reason })
      if (r.ok) {
        toast.success(`Đã từ chối ${ticket.code} — điểm đã trả lại ${ticket.person}`)
        setStep("idle")
        router.refresh()
      } else {
        setError(r.error.message)
        if (r.error.code !== "VALIDATION_ERROR") router.refresh()
      }
    })

  return (
    <article className="flex flex-col gap-3 rounded-2xl border bg-card p-4" aria-label={`Ticket ${ticket.code}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-base font-bold tracking-wide">{ticket.code}</p>
          <p className="truncate text-base font-semibold">{ticket.person}</p>
          <p className="text-xs text-muted-foreground">Tạo lúc {dateTime(ticket.createdAt)}</p>
        </div>
        <Badge variant={s.variant}>
          <s.Icon aria-hidden /> {s.label}
        </Badge>
      </div>

      <ul className="flex flex-col divide-y rounded-xl bg-muted/40 px-3 text-sm">
        {ticket.lines.map((l) => (
          <li key={l.itemName} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{l.itemName}</span>
              <span className="block text-xs text-muted-foreground">{formatVnd(l.priceVnd)} · {l.unitPoints} điểm / phần</span>
            </span>
            <span className="font-semibold tabular-nums">×{l.quantity}</span>
            <span className="w-14 text-right tabular-nums">{l.unitPoints * l.quantity}</span>
          </li>
        ))}
        <li className="flex justify-between py-2 font-bold">
          <span>Tổng điểm</span>
          <span className="text-reward tabular-nums">{ticket.totalPoints}</span>
        </li>
      </ul>

      {ticket.status === "CONFIRMED" && (
        <p className="flex items-center gap-1.5 text-sm text-success">
          <CircleCheck className="size-4" aria-hidden /> Đã giao{ticket.handledAt ? ` lúc ${dateTime(ticket.handledAt)}` : ""}
          {ticket.handledBy ? ` · ${ticket.handledBy}` : ""} · đã trừ {ticket.totalPoints} điểm
        </p>
      )}
      {ticket.status === "REJECTED" && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <CircleX className="mr-1 inline size-4" aria-hidden />
          Từ chối{ticket.handledAt ? ` lúc ${dateTime(ticket.handledAt)}` : ""}
          {ticket.handledBy ? ` · ${ticket.handledBy}` : ""}: {ticket.rejectReason}
        </p>
      )}

      {ticket.status === "PENDING" && step === "idle" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button className="h-12 text-base font-bold" onClick={() => setStep("confirm")}>
            <CircleCheck aria-hidden /> Xác nhận đã giao hàng
          </Button>
          <Button variant="outline" className="h-12 text-base" onClick={() => setStep("reject")}>
            <CircleX aria-hidden /> Từ chối yêu cầu
          </Button>
        </div>
      )}

      {ticket.status === "PENDING" && step === "confirm" && (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-primary/40 p-3">
          <p className="text-sm">
            Chỉ xác nhận sau khi đã giao đủ đồ cho <b>{ticket.person}</b>. Hệ thống sẽ trừ <b className="text-reward">{ticket.totalPoints} điểm</b>.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-11" disabled={pending} onClick={confirm}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CircleCheck aria-hidden />} Đã giao, trừ điểm
            </Button>
            <Button variant="ghost" className="h-11" disabled={pending} onClick={() => setStep("idle")}>
              Chưa
            </Button>
          </div>
        </div>
      )}

      {ticket.status === "PENDING" && step === "reject" && (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-destructive/40 p-3">
          <label htmlFor={`reason-${ticket.id}`} className="text-sm font-medium">
            Lý do từ chối <span className="text-destructive">*</span>
          </label>
          <Textarea
            id={`reason-${ticket.id}`}
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            placeholder="VD: Món đã hết, hẹn nhân viên đổi món khác"
            aria-invalid={!!error}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="destructive" className="h-11" disabled={pending || !reason.trim()} onClick={reject}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CircleX aria-hidden />} Từ chối
            </Button>
            <Button variant="ghost" className="h-11" disabled={pending} onClick={() => { setStep("idle"); setError(null) }}>
              Quay lại
            </Button>
          </div>
        </div>
      )}
    </article>
  )
}

/** Lưới Ticket — 1 cột trên điện thoại, 2 cột từ màn rộng. */
export function TicketBoard({ tickets }: { tickets: TicketView[] }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-2">
      {tickets.map((t) => (
        <TicketRow key={t.id} ticket={t} />
      ))}
    </div>
  )
}
