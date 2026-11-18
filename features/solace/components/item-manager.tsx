"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Plus, Search } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { upsertSolaceItem } from "../actions"
import type { CatalogItem } from "../catalog"
import { formatVnd, pointsFor } from "../engine"
import { Pagination } from "@/components/pagination"
import { PAGE_SIZE, paginate } from "@/lib/pagination"

type Draft = { id?: string; name: string; price: string; isAddon: boolean; active: boolean }
const EMPTY: Draft = { name: "", price: "", isAddon: false, active: true }

/** SCR-021 — Nhân viên Solace: danh mục món (FR-039, API-047): thêm / sửa tên, giá, phụ thu, ẩn; giá điểm xem trước theo BR-029. */
export function ItemManager({ items, vndPerPoint }: { items: CatalogItem[]; vndPerPoint: number }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return items.filter((i) => !k || i.name.toLowerCase().includes(k))
  }, [items, q])
  // 20 món / trang, trang là state (lọc tại trình duyệt — lib/pagination.ts); gõ tìm → về trang 1
  const shown = paginate(list, page, PAGE_SIZE.table)
  const price = draft ? Number(draft.price.replace(/\D/g, "")) : 0

  function open(i?: CatalogItem) {
    setErrors({})
    setDraft(i ? { id: i.id, name: i.name, price: String(i.priceVnd), isAddon: i.isAddon, active: i.active } : EMPTY)
  }

  function save() {
    if (!draft) return
    start(async () => {
      const r = await upsertSolaceItem({ id: draft.id, name: draft.name, priceVnd: price, isAddon: draft.isAddon, active: draft.active })
      if (r.ok) {
        toast.success(draft.id ? "Đã lưu món" : "Đã thêm món")
        setDraft(null)
        router.refresh()
      } else setErrors({ [r.field || "form"]: r.error.message })
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm món…" className="pl-9" aria-label="Tìm món" />
        </div>
        <Button className="gap-1.5" onClick={() => open()}>
          <Plus aria-hidden /> Thêm món
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Món</th>
              <th className="px-3 py-2 text-right font-medium">Giá bán</th>
              <th className="px-3 py-2 text-right font-medium">Giá điểm</th>
              <th className="px-3 py-2 font-medium">Tình trạng</th>
              <th className="w-12 px-3 py-2"><span className="sr-only">Sửa</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.items.map((i) => (
              <tr key={i.id} className={i.active ? "" : "text-muted-foreground"}>
                <td className="px-3 py-2">{i.name}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatVnd(i.priceVnd)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{i.isAddon ? "—" : i.points}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {!i.active && <Badge variant="secondary">Đã ẩn</Badge>}
                    {i.isAddon && <Badge variant="outline">Phụ thu</Badge>}
                    {i.active && !i.isAddon && (i.availability === "AVAILABLE" ? <Badge variant="success">Còn</Badge> : <Badge variant="warning">Tạm hết</Badge>)}
                  </div>
                </td>
                <td className="px-3 py-1">
                  <Button variant="ghost" size="icon" onClick={() => open(i)} aria-label={`Sửa ${i.name}`}>
                    <Pencil aria-hidden />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={shown.page}
        pages={shown.pages}
        total={shown.total}
        pageSize={shown.pageSize}
        onPage={setPage}
        label="Trang danh mục món"
        unit="món"
      />

      <Sheet open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {draft && (
            <>
              <SheetHeader>
                <SheetTitle>{draft.id ? "Sửa món" : "Thêm món"}</SheetTitle>
                <SheetDescription>Giá điểm = giá bán ÷ {vndPerPoint} đ, làm tròn lên bội số 10.</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="item-name">Tên món</Label>
                  <Input id="item-name" value={draft.name} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-invalid={!!errors.name} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="item-price">Giá bán (đ)</Label>
                  <Input
                    id="item-price"
                    inputMode="numeric"
                    value={draft.price ? new Intl.NumberFormat("vi-VN").format(price) : ""}
                    onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/\D/g, "").slice(0, 8) })}
                    aria-invalid={!!errors.priceVnd}
                    className="tabular-nums"
                  />
                  {price > 0 && !draft.isAddon && <p className="text-xs text-muted-foreground">Giá điểm: {pointsFor(price, vndPerPoint)} điểm</p>}
                  {errors.priceVnd && <p className="text-xs text-destructive">{errors.priceVnd}</p>}
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={draft.isAddon} onChange={(e) => setDraft({ ...draft, isAddon: e.target.checked })} />
                  Món phụ thu (không đổi riêng bằng điểm)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
                  Hiện trong danh mục
                </label>
                {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}
              </div>
              <SheetFooter className="px-4">
                <Button disabled={pending} onClick={save}>{pending ? "Đang lưu…" : "Lưu"}</Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
