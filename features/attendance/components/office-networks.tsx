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
import { deleteOfficeNetwork, upsertOfficeNetwork } from "../actions"
import type { OfficeNetworkRow } from "../networks"

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

/** SCR-019 — thêm dải IP (FR-010, API-018). `suggestIp` = IP của chính Admin lúc này (để thêm nhanh khi đang ở văn phòng). */
export function OfficeNetworkForm({ suggestIp }: { suggestIp: string | null }) {
  const [cidr, setCidr] = useState("")
  const [kind, setKind] = useState<"ALLOW" | "BLOCK">("ALLOW")
  const [label, setLabel] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  return (
    <form
      className="grid items-end gap-3 md:grid-cols-[1.5fr_1fr_1.5fr_auto]"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await upsertOfficeNetwork({ cidr, kind, label })
          if (!r.ok) return setError(r.error.message)
          toast.success(`Đã thêm ${r.data.cidr}`)
          setCidr("")
          setLabel("")
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="net-cidr">Dải IP (IPv4 / IPv6)</Label>
        <Input id="net-cidr" value={cidr} onChange={(e) => setCidr(e.target.value)} placeholder="203.0.113.0/24" className="h-9 font-mono" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="net-kind">Loại</Label>
        <select id="net-kind" value={kind} onChange={(e) => setKind(e.target.value as "ALLOW" | "BLOCK")} className={selectClass}>
          <option value="ALLOW">Văn phòng (cho chấm)</option>
          <option value="BLOCK">Chặn (VD IP của VPN)</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="net-label">Tên gợi nhớ</Label>
        <Input id="net-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Wi-Fi văn phòng" className="h-9" />
      </div>
      <Button type="submit" variant="outline" className="h-9" disabled={pending}>
        Thêm
      </Button>
      {suggestIp && (
        <p className="text-[13px] text-muted-foreground md:col-span-4">
          IP bạn đang dùng: <span className="font-mono text-foreground">{suggestIp}</span>{" "}
          <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setCidr(suggestIp)}>
            Dùng IP này
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive md:col-span-4">
          {error}
        </p>
      )}
    </form>
  )
}

export function OfficeNetworkRowItem({ row }: { row: OfficeNetworkRow }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  return (
    <div className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="font-mono text-sm">{row.cidr}</span>
        <Badge variant={row.kind === "ALLOW" ? "success" : "destructive"}>{row.kind === "ALLOW" ? "Văn phòng" : "Chặn"}</Badge>
        <span className="text-sm text-muted-foreground">{row.label}</span>
      </div>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <Button variant="ghost" size="icon" aria-label={`Xoá ${row.cidr}`} onClick={() => setOpen(true)} disabled={pending}>
          <Trash2 aria-hidden />
        </Button>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá dải {row.cidr}?</AlertDialogTitle>
            <AlertDialogDescription>
              {row.kind === "ALLOW" ? "Nhân viên dùng mạng này sẽ không chấm công được nữa." : "IP trong dải này sẽ không còn bị chặn."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteOfficeNetwork({ id: row.id })
                  if (r.ok) {
                    toast.success(`Đã xoá ${row.cidr}`)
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
