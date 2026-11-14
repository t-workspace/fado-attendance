"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { setItemAvailability } from "../actions"
import type { CatalogItem } from "../catalog"
import { formatVnd } from "../engine"

/** SCR-022 / SCR-021 — công tắc Còn / Tạm hết từng món (FR-039, API-048, REQ-25). */
export function AvailabilityList({ items, large = false }: { items: CatalogItem[]; large?: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [, start] = useTransition()
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return items.filter((i) => !i.isAddon && i.active && (!k || i.name.toLowerCase().includes(k)))
  }, [items, q])

  function toggle(i: CatalogItem, availability: CatalogItem["availability"]) {
    if (i.availability === availability) return
    setPendingId(i.id)
    start(async () => {
      const r = await setItemAvailability({ id: i.id, availability })
      setPendingId(null)
      if (r.ok) {
        toast.success(`${i.name}: ${availability === "AVAILABLE" ? "Còn" : "Tạm hết"}`)
        router.refresh()
      } else toast.error(r.error.message)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm món…" className="pl-9" aria-label="Tìm món" />
      </div>
      <ul className="flex flex-col divide-y rounded-xl border">
        {list.map((i) => (
          <li key={i.id} className={cn("flex items-center gap-3 px-3 py-2", large && "py-3")}>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate", large ? "text-lg" : "text-sm")}>{i.name}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatVnd(i.priceVnd)} · {i.points} điểm
              </p>
            </div>
            <div role="radiogroup" aria-label={`Tình trạng ${i.name}`} className="flex shrink-0 rounded-lg bg-muted p-0.5">
              {(["AVAILABLE", "OUT_OF_STOCK"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={i.availability === a}
                  disabled={pendingId === i.id}
                  onClick={() => toggle(i, a)}
                  className={cn(
                    "rounded-md px-3 font-medium transition-colors",
                    large ? "h-11 text-base" : "h-8 text-sm",
                    i.availability === a ? (a === "AVAILABLE" ? "bg-success text-white" : "bg-background text-foreground shadow-sm") : "text-muted-foreground",
                  )}
                >
                  {a === "AVAILABLE" ? "Còn" : "Tạm hết"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
