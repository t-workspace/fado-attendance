"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Coffee, Search } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { createRedemption } from "../actions"
import type { CatalogItem } from "../catalog"
import { formatVnd } from "../engine"

/** Bộ lọc nhanh: tất cả · chỉ món đủ điểm · một mức điểm. */
type Filter = "all" | "affordable" | number

/**
 * SCR-010 — danh mục Solace (FR-039, AC-114): nhóm theo giá điểm, tìm theo tên. Thanh tìm + chip lọc dính trên đầu
 * (lọc theo mức điểm / "Đủ điểm") và lưới 2 cột để khỏi phải kéo dài. Món phụ thu / Tạm hết không đổi được; chưa đủ điểm
 * hoặc hết lượt hôm nay → ô khoá kèm lý do. Chọn món → xác nhận → phiếu QR (FR-040).
 */
export function SolaceCatalog({ items, available, remainingToday }: { items: CatalogItem[]; available: number; remainingToday: number }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [picked, setPicked] = useState<CatalogItem | null>(null)
  const [pending, start] = useTransition()

  const redeemables = useMemo(() => items.filter((i) => !i.isAddon), [items])
  const tiers = useMemo(() => [...new Set(redeemables.map((i) => i.points))].sort((a, b) => a - b), [redeemables])
  const affordable = (i: CatalogItem) => i.availability === "AVAILABLE" && i.points <= available
  const affordableCount = redeemables.filter(affordable).length
  const addons = items.filter((i) => i.isAddon)

  const groups = useMemo(() => {
    const key = q.trim().toLowerCase()
    const list = redeemables.filter(
      (i) =>
        (!key || i.name.toLowerCase().includes(key)) &&
        (filter === "all" ||
          (filter === "affordable" ? i.availability === "AVAILABLE" && i.points <= available : i.points === filter)),
    )
    const map = new Map<number, CatalogItem[]>()
    for (const i of list) map.set(i.points, [...(map.get(i.points) ?? []), i])
    return [...map.entries()].sort((a, b) => a[0] - b[0])
  }, [redeemables, q, filter, available])

  // Hết lượt hôm nay báo một lần ở trên, ô món chỉ ghi ngắn
  const blockReason = (i: CatalogItem) =>
    i.availability !== "AVAILABLE" ? "Tạm hết" : remainingToday <= 0 ? "Hết lượt" : available < i.points ? `Thiếu ${i.points - available}` : null

  function redeem(item: CatalogItem) {
    start(async () => {
      const r = await createRedemption({ itemId: item.id, idempotencyKey: crypto.randomUUID() })
      if (r.ok) {
        toast.success("Đã tạo phiếu — đưa mã cho quầy trong 15 phút")
        setPicked(null)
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
    // Đang cuộn sâu → đưa danh sách lên ngay dưới thanh lọc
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
        <div
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Lọc món"
        >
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

      {remainingToday <= 0 && (
        <p className="rounded-xl border border-dashed px-3 py-2 text-center text-sm text-muted-foreground">
          Hôm nay bạn đã đổi đủ lượt — mai quay lại nhé.
        </p>
      )}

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
              const reason = blockReason(i)
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    disabled={!!reason || pending}
                    onClick={() => setPicked(i)}
                    aria-label={reason ? `${i.name} — ${reason}` : `Đổi ${i.name}, ${i.points} điểm`}
                    className={cn(
                      "flex h-full min-h-[76px] w-full flex-col justify-between gap-2 rounded-xl border bg-card p-3 text-left transition-colors",
                      reason ? "cursor-not-allowed" : "hover:border-primary active:bg-muted",
                      i.availability !== "AVAILABLE" && "opacity-60",
                    )}
                  >
                    <span className="flex items-start gap-2">
                      <Coffee className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="line-clamp-2 text-sm leading-snug font-medium">{i.name}</span>
                    </span>
                    {reason ? (
                      <Badge variant="secondary" className="self-end tabular-nums">
                        {reason}
                      </Badge>
                    ) : (
                      <span className="self-end text-xs font-semibold text-primary">Đổi →</span>
                    )}
                  </button>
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

      <Sheet open={!!picked} onOpenChange={(o) => !o && setPicked(null)}>
        <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-2xl pb-6">
          {picked && (
            <>
              <SheetHeader className="text-center">
                <SheetTitle className="text-lg">Đổi {picked.name}?</SheetTitle>
                <SheetDescription>
                  Giữ {picked.points} điểm trong 15 phút. Quầy xác nhận mới trừ điểm; quá 15 phút điểm tự trả lại. Không trả thêm tiền.
                </SheetDescription>
              </SheetHeader>
              <div className="flex justify-center gap-6 px-4 text-center text-sm">
                <div>
                  <p className="text-muted-foreground">Khả dụng</p>
                  <p className="text-lg font-bold tabular-nums">{available}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sau khi đổi</p>
                  <p className="text-lg font-bold tabular-nums">{available - picked.points}</p>
                </div>
              </div>
              <SheetFooter className="px-4">
                <Button className="h-12 w-full text-base" disabled={pending} onClick={() => redeem(picked)}>
                  {pending ? "Đang tạo phiếu…" : `Đổi ${picked.points} điểm`}
                </Button>
                <Button variant="ghost" className="h-11 w-full" onClick={() => setPicked(null)}>
                  Thôi
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
