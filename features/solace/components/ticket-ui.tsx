"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Ban, CircleCheck, CircleX, Clock } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cancelTicket } from "../actions"
import type { TicketStatus, TicketView } from "../tickets"

export const TICKET_STATUS: Record<TicketStatus, { label: string; variant: "reward" | "success" | "destructive" | "secondary"; Icon: typeof Clock }> = {
  PENDING: { label: "Chờ xác nhận", variant: "reward", Icon: Clock },
  CONFIRMED: { label: "Đã xác nhận", variant: "success", Icon: CircleCheck },
  REJECTED: { label: "Đã từ chối", variant: "destructive", Icon: CircleX },
  CANCELLED: { label: "Đã huỷ", variant: "secondary", Icon: Ban },
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })

export const linesText = (t: Pick<TicketView, "lines">) => t.lines.map((l) => `${l.itemName} ×${l.quantity}`).join(", ")

/**
 * Đồng bộ trạng thái Ticket giữa nhân viên và Solace: làm mới dữ liệu server mỗi 5 giây (chỉ khi tab đang hiện) và báo
 * toast khi một Ticket đổi trạng thái (nhân viên: kết quả xử lý; Solace: có Ticket mới).
 */
export function TicketWatcher({ tickets, mode }: { tickets: { id: string; code: string; status: TicketStatus }[]; mode: "employee" | "solace" }) {
  const router = useRouter()
  const seen = useRef<Map<string, TicketStatus> | null>(null)

  useEffect(() => {
    const prev = seen.current
    const next = new Map(tickets.map((t) => [t.id, t.status]))
    if (prev) {
      if (mode === "employee") {
        for (const t of tickets) {
          const before = prev.get(t.id)
          if (before !== "PENDING" || t.status === "PENDING") continue
          if (t.status === "CONFIRMED") toast.success(`Yêu cầu ${t.code} đã được xác nhận — điểm đã trừ`)
          else if (t.status === "REJECTED") toast.error(`Yêu cầu ${t.code} bị từ chối — điểm đã trả lại`)
        }
      } else {
        const fresh = tickets.filter((t) => t.status === "PENDING" && !prev.has(t.id))
        if (fresh.length > 0) toast.info(`Có ${fresh.length} yêu cầu đổi điểm mới`)
      }
    }
    seen.current = mode === "solace" && prev ? new Map([...prev, ...next]) : next
  }, [tickets, mode])

  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh()
    }, 5000)
    return () => clearInterval(poll)
  }, [router])

  return null
}

/** Thẻ Ticket của nhân viên: mã, trạng thái, món × số lượng, điểm, lý do từ chối; Huỷ khi còn PENDING. */
export function TicketCard({ ticket }: { ticket: TicketView }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [confirming, setConfirming] = useState(false)
  const s = TICKET_STATUS[ticket.status]

  const cancel = () =>
    start(async () => {
      const r = await cancelTicket({ id: ticket.id })
      if (r.ok) toast.success(`Đã huỷ yêu cầu — ${ticket.totalPoints} điểm đã trả lại`)
      else toast.error(r.error.message)
      setConfirming(false)
      router.refresh()
    })

  return (
    <article className="flex flex-col gap-2 rounded-xl border bg-card p-3" aria-label={`Yêu cầu ${ticket.code}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-bold tracking-wide">{ticket.code}</span>
        <Badge variant={s.variant}>
          <s.Icon aria-hidden /> {s.label}
        </Badge>
      </div>
      <ul className="flex flex-col gap-0.5 text-sm">
        {ticket.lines.map((l) => (
          <li key={l.itemName} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">
              {l.itemName} <span className="text-muted-foreground">×{l.quantity}</span>
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{l.unitPoints * l.quantity}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-xs text-muted-foreground">{dateTime(ticket.createdAt)}</span>
        <span className="font-bold text-reward tabular-nums">{ticket.totalPoints} điểm</span>
      </div>
      {ticket.status === "PENDING" && <p className="text-xs text-muted-foreground">Đang giữ {ticket.totalPoints} điểm — đến quầy Solace nhận đồ, điểm chỉ trừ khi quầy xác nhận đã giao.</p>}
      {ticket.status === "CONFIRMED" && (
        <p className="text-xs text-success">
          Đã giao · trừ {ticket.totalPoints} điểm{ticket.handledAt ? ` lúc ${dateTime(ticket.handledAt)}` : ""}
          {ticket.handledBy ? ` · ${ticket.handledBy}` : ""}
        </p>
      )}
      {ticket.status === "REJECTED" && (
        <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
          Lý do từ chối: {ticket.rejectReason} <span className="text-muted-foreground">(điểm đã trả lại)</span>
        </p>
      )}
      {ticket.status === "CANCELLED" && <p className="text-xs text-muted-foreground">Bạn đã huỷ · điểm đã trả lại</p>}
      {ticket.status === "PENDING" &&
        (confirming ? (
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" className="flex-1" disabled={pending} onClick={cancel}>
              {pending ? "Đang huỷ…" : "Huỷ yêu cầu"}
            </Button>
            <Button variant="ghost" size="sm" className="flex-1" disabled={pending} onClick={() => setConfirming(false)}>
              Giữ lại
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            Huỷ yêu cầu
          </Button>
        ))}
    </article>
  )
}
