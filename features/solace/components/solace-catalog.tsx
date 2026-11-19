"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Coffee, Minus, Plus, Search, ShoppingBasket } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { createTicket } from "../actions"
import type { CatalogItem } from "../catalog"
import { formatVnd, MAX_LINE_QTY, MAX_TICKET_QTY } from "../engine"

/** Bộ lọc nhanh: tất cả · chỉ món đủ điểm · một mức điểm. */
type Filter = "all" | "affordable" | number

/**
 * SCR-010 — chọn đồ ăn / thức uống + số lượng để đổi điểm (FR-039, FR-040). Nhóm theo giá điểm, tìm theo tên, lọc theo mức
 * điểm. Chạm món để thêm, dùng − / + chỉnh số lượng; thanh tổng dính phía dưới hiện tổng điểm cần dùng → "Tạo yêu cầu đổi
 * điểm" (Ticket PENDING, điểm bị giữ, chưa trừ). Món phụ thu / Tạm hết không chọn được.
 */
export function SolaceCatalog({ items, available }: { items: CatalogItem[]; available: number }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [cart, setCart] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()

  const redeemables = useMemo(() => items.filter((i) => !i.isAddon), [items])
  const tiers = useMemo(() => [...new Set(redeemables.map((i) => i.points))].sort((a, b) => a - b), [redeemables])
  const addons = items.filter((i) => i.isAddon)
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])

  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ item: byId.get(id)!, qty }))
    .filter((l) => l.item && l.qty > 0)
  const totalQty = lines.reduce((s, l) => s + l.qty, 0)
  const total = lines.reduce((s, l) => s + l.qty * l.item.points, 0)
  const short = total - available

  const affordableCount = redeemables.filter((i) => i.availability === "AVAILABLE" && i.points <= available).length

  const groups = useMemo(() => {
    const key = q.trim().toLowerCase()
    const list = redeemables.filter(
      (i) =>
        (!key || i.name.toLowerCase().includes(key)) &&
        (filter === "all" || (filter === "affordable" ? i.availability === "AVAILABLE" && i.points <= available : i.points === filter)),
    )
    const map = new Map<number, CatalogItem[]>()
    for (const i of list) map.set(i.points, [...(map.get(i.points) ?? []), i])
    return [...map.entries()].sort((a, b) => a[0] - b[0])
  }, [redeemables, q, filter, available])

  function change(item: CatalogItem, delta: number) {
    setCart((c) => {
      const cur = c[item.id] ?? 0
      const next = Math.min(MAX_LINE_QTY, Math.max(0, cur + delta))
      if (delta > 0 && cur >= MAX_LINE_QTY) {
        toast.error(`Mỗi món tối đa ${MAX_LINE_QTY} phần`)
        return c
      }
      if (delta > 0 && totalQty >= MAX_TICKET_QTY) {
        toast.error(`Mỗi yêu cầu tối đa ${MAX_TICKET_QTY} phần`)
        return c
      }
      const rest = { ...c }
      delete rest[item.id]
      return next > 0 ? { ...rest, [item.id]: next } : rest
    })
  }

  function submit() {
    start(async () => {
      const r = await createTicket({
        items: lines.map((l) => ({ itemId: l.item.id, quantity: l.qty })),
        idempotencyKey: crypto.randomUUID(),
      })
      if (r.ok) {
        toast.success(`Đã tạo yêu cầu ${r.data.code} — giữ ${r.data.totalPoints} điểm, chờ Solace xác nhận`)
        setCart({})
        setOpen(false)
        router.refresh()
        window.scrollTo({ top: 0, behavior: "smooth" })
      } else toast.error(r.error.message)
    })
  }

  const chips: { key: Filter; label: string }[] = [
    { key: "all", label: "Tất cả" },
    { key: "affordable", label: `Đủ điểm (${affordableCount})` },
    ...tiers.map((t) => ({ key: t, label: `${t} điểm` })),
  ]

  function pick(next: Filter) {
    setFilter(filter === next && next !== "all" ? "all" : next)
    const el = document.getElementById("solace-catalog")
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div id="solace-catalog" className="flex scroll-mt-0 flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-b bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm món…" className="pl-9" aria-label="Tìm món" />
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Lọc món">
          {chips.map((c) => {
            const on = filter === c.key
            return (
              <button
                key={String(c.key)}
                type="button"
                aria-pressed={on}
                onClick={() => pick(c.key)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3 text-xs font-medium whitespace-nowrap tabular-nums transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                {c.label}
              </button>
            )
          })}
        </div>
      </div>

      {groups.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {filter === "affordable" && !q.trim() ? "Chưa đủ điểm cho món nào — tích thêm chút nhé." : "Không có món nào khớp."}
        </p>
      )}

      {groups.map(([points, list]) => (
        <section key={points} className="flex flex-col gap-1.5">
          <h2 className="flex items-baseline gap-2 text-sm font-semibold">
            <span className="text-reward tabular-nums">{points} điểm</span>
            <span className="text-xs font-normal text-muted-foreground">
              {formatVnd(list[0]!.priceVnd)} · {list.length} món
            </span>
          </h2>
          <ul className="grid grid-cols-2 gap-2">
            {list.map((i) => {
              const qty = cart[i.id] ?? 0
              const out = i.availability !== "AVAILABLE"
              return (
                <li key={i.id}>
                  <div
                    className={cn(
                      "flex h-full min-h-[76px] w-full flex-col justify-between gap-2 rounded-xl border bg-card p-3 text-left transition-colors",
                      qty > 0 && "border-primary bg-primary/5",
                      out && "opacity-60",
                    )}
                  >
                    <span className="flex items-start gap-2">
                      <Coffee className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="line-clamp-2 text-sm leading-snug font-medium">{i.name}</span>
                    </span>
                    {out ? (
                      <Badge variant="secondary" className="self-end">
                        Tạm hết
                      </Badge>
                    ) : qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => change(i, 1)}
                        aria-label={`Thêm ${i.name}, ${i.points} điểm`}
                        className="flex h-9 items-center justify-center gap-1 self-end rounded-lg border px-3 text-xs font-semibold text-primary hover:bg-muted active:bg-muted"
                      >
                        <Plus className="size-3.5" aria-hidden /> Thêm
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 self-end" role="group" aria-label={`Số lượng ${i.name}`}>
                        <button type="button" onClick={() => change(i, -1)} aria-label={`Bớt ${i.name}`} className="flex size-9 items-center justify-center rounded-lg border hover:bg-muted">
                          <Minus className="size-4" aria-hidden />
                        </button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">
                          {qty}
                        </span>
                        <button type="button" onClick={() => change(i, 1)} aria-label={`Thêm ${i.name}`} className="flex size-9 items-center justify-center rounded-lg border hover:bg-muted">
                          <Plus className="size-4" aria-hidden />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {addons.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Phụ thu (trả tiền tại quầy, không đổi bằng điểm): {addons.map((a) => `${a.name} ${formatVnd(a.priceVnd)}`).join(" · ")}
        </p>
      )}

      {/* Thanh tổng dính trên thanh điều hướng dưới */}
      {totalQty > 0 && (
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px)+0.5rem)] z-10 flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-lg">
          <ShoppingBasket className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{totalQty} phần đã chọn</p>
            <p className={cn("text-lg leading-tight font-bold tabular-nums", short > 0 ? "text-destructive" : "text-reward")}>{total} điểm</p>
          </div>
          <Button className="h-11 px-4" onClick={() => setOpen(true)}>
            Xem yêu cầu
          </Button>
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-[480px] rounded-t-2xl pb-6">
          <SheetHeader className="text-center">
            <SheetTitle className="text-lg">Yêu cầu đổi điểm</SheetTitle>
            <SheetDescription>Điểm được giữ, chưa trừ. Solace giao đồ tại quầy rồi bấm xác nhận thì mới trừ chính thức.</SheetDescription>
          </SheetHeader>
          <ul className="flex flex-col divide-y overflow-y-auto px-4 text-sm">
            {lines.map((l) => (
              <li key={l.item.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 flex-1 truncate">{l.item.name}</span>
                <span className="text-muted-foreground tabular-nums">×{l.qty}</span>
                <span className="w-14 text-right font-semibold tabular-nums">{l.qty * l.item.points}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-center gap-6 px-4 text-center text-sm">
            <div>
              <p className="text-muted-foreground">Tổng điểm cần dùng</p>
              <p className="text-lg font-bold text-reward tabular-nums">{total}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Khả dụng</p>
              <p className="text-lg font-bold tabular-nums">{available}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Còn lại</p>
              <p className={cn("text-lg font-bold tabular-nums", short > 0 && "text-destructive")}>{available - total}</p>
            </div>
          </div>
          {short > 0 && <p className="px-4 text-center text-sm text-destructive">Chưa đủ điểm — thiếu {short}. Bớt món để tiếp tục.</p>}
          <SheetFooter className="px-4">
            <Button className="h-12 w-full text-base" disabled={pending || short > 0} onClick={submit}>
              {pending ? "Đang tạo yêu cầu…" : "Tạo yêu cầu đổi điểm"}
            </Button>
            <Button variant="ghost" className="h-11 w-full" onClick={() => setOpen(false)}>
              Chọn thêm món
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
