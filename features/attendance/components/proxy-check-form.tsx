"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { proxyCheck, setNoSuitableDevice } from "../hr-actions"
import type { ProxyPerson } from "../proxy"

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
const OTHER = "__other"

/**
 * SCR-013 — HR chọn người → Vào / Ra → lý do → Chấm hộ (UC-011, FR-027; STYLE_DESIGN §4). Giờ ghi = giờ bấm.
 * Không chấm hộ cho chính mình (BR-001 — server chặn, giao diện khoá).
 */
export function ProxyCheckForm({ people, meId, reasons }: { people: ProxyPerson[]; meId: string; reasons: readonly string[] }) {
  const router = useRouter()
  const [userId, setUserId] = useState("")
  const [reason, setReason] = useState("")
  const [other, setOther] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [key, setKey] = useState(() => crypto.randomUUID())
  const person = people.find((p) => p.id === userId)
  const kind: "IN" | "OUT" = person?.inAt ? "OUT" : "IN"
  const self = userId === meId

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!person) return setError("Chọn người cần chấm hộ")
    const text = reason === OTHER ? other.trim() : reason
    if (!text) return setError("Vui lòng chọn hoặc nhập lý do chấm hộ")
    start(async () => {
      const res = await proxyCheck({ userId, kind, reason: text, idempotencyKey: key })
      if (res.ok) {
        toast.success(`Đã chấm ${kind === "IN" ? "vào" : "ra"} hộ ${person.fullName} lúc ${res.data.time}`)
        setKey(crypto.randomUUID())
        setReason("")
        setOther("")
        router.refresh()
      } else setError(res.error.message)
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="proxy-user">Người được chấm (có mặt trước bạn)</Label>
        <select id="proxy-user" value={userId} onChange={(e) => { setUserId(e.target.value); setError(null) }} className={selectClass}>
          <option value="">— Chọn người —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id} disabled={p.id === meId}>
              {p.fullName}
              {p.id === meId ? " (bạn)" : ""}
              {p.inAt ? ` · vào ${p.inAt}` : ""}
              {p.outAt ? ` · ra ${p.outAt}` : ""}
            </option>
          ))}
        </select>
        {person && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              Hôm nay: {person.inAt ? `vào ${person.inAt}` : "chưa chấm vào"}
              {person.outAt ? ` · ra ${person.outAt}` : ""}
            </span>
            {person.noSuitableDevice && <Badge variant="info">Không có máy phù hợp</Badge>}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="proxy-reason">Lý do</Label>
        <select id="proxy-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={selectClass} aria-invalid={!!error && !reason}>
          <option value="">— Chọn lý do —</option>
          {reasons.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
          <option value={OTHER}>Lý do khác…</option>
        </select>
        {reason === OTHER && (
          <Input aria-label="Lý do khác" value={other} maxLength={300} onChange={(e) => setOther(e.target.value)} placeholder="Nhập lý do" className="h-11" />
        )}
      </div>

      {person && (
        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          {person.noSuitableDevice
            ? "Người này có cờ \"Không có máy phù hợp\": chấm hộ tính như tự chấm (có hộp quà, dư công, chuỗi 🔥)."
            : "Chấm hộ được tính công và giữ chuỗi 🔥 (tối đa 2 lần / tháng, chung với bù công), không có điểm ngày đó."}
        </p>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className={cn("h-11")} disabled={pending || !person || self}>
        {pending ? "Đang chấm…" : person ? `Chấm ${kind === "IN" ? "vào" : "ra"} hộ ngay` : "Chấm hộ"}
      </Button>
    </form>
  )
}

/** Bật / tắt cờ "Không có máy phù hợp" (BR-023). */
export function NoDeviceToggle({ userId, value, disabled, name }: { userId: string; value: boolean; disabled?: boolean; name: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      variant={value ? "secondary" : "outline"}
      size="sm"
      disabled={pending || disabled}
      aria-pressed={value}
      title={disabled ? "Không tự đổi cờ cho chính mình" : undefined}
      onClick={() =>
        start(async () => {
          const res = await setNoSuitableDevice({ userId, value: !value })
          if (res.ok) toast.success(res.data.noSuitableDevice ? `Đã bật cờ cho ${name}` : `Đã tắt cờ cho ${name}`)
          else toast.error(res.error.message)
        })
      }
    >
      {value ? "Đang bật · Tắt" : "Bật cờ"}
    </Button>
  )
}
