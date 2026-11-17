"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { Honoree } from "../engine/honors"
import { percentLabel } from "../labels"

/** Hiện ô tìm khi danh sách dài hơn mức này; mỗi lần "Xem thêm" mở thêm PAGE tên */
const SEARCH_FROM = 12
const PAGE = 12

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()

/**
 * SCR-026 — bảng vinh danh chuyên cần một tháng (FR-051, BR-037). PO 17/11 lần 6: kiểu danh bạ quá đơn giản, thiếu trang
 * trọng → **bố cục như một bản ghi nhận chính thức**, sự trang trọng đến từ chữ và nhịp khoảng trắng, không từ trang trí
 * (vẫn không băng màu, icon trong vòng tròn, chữ hoa giãn, căn giữa, vàng kim — lần 5):
 * dòng nhỏ "Vinh danh chuyên cần" + badge trạng thái · tháng chữ lớn · một câu ghi nhận (tiêu chí) · hàng số liệu ngăn
 * bằng đường kẻ (số người đạt · cập nhật / chốt) · danh sách **một cột** (PO 17/11: hai cột khó đọc): chữ viết tắt · họ tên
 * (không cắt chữ) · phòng ban dòng dưới.
 * Thứ tự ABC (tên gọi) từ server; không thứ hạng, không số liệu từng người.
 */
export function HonorBoard({
  month,
  status,
  closed = false,
  asOf,
  diamondRate,
  honorees,
  diamondCount,
  hiddenCount,
}: {
  /** "Tháng 11/2026" */
  month: string
  status: string
  closed?: boolean
  /** Tháng đang mở: "17/11" (cập nhật đến) */
  asOf?: string
  /** Ngưỡng 💎 của tháng (v2: 0,9) */
  diamondRate: number
  honorees: Honoree[]
  diamondCount: number
  hiddenCount: number
}) {
  const [q, setQ] = useState("")
  const [limit, setLimit] = useState(PAGE)
  const matched = useMemo(() => {
    const needle = fold(q.trim())
    return needle ? honorees.filter((h) => fold(`${h.name} ${h.unit ?? ""}`).includes(needle)) : honorees
  }, [honorees, q])
  const shown = matched.slice(0, limit)
  const remaining = matched.length - shown.length
  const criterion = diamondRate >= 1 ? "trọn 100%" : `từ ${percentLabel(diamondRate)}`

  return (
    <section aria-label={`Vinh danh chuyên cần ${month}`} className="flex flex-col rounded-xl border bg-card">
      <header className="flex flex-col gap-1.5 p-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-primary">Vinh danh chuyên cần</p>
          <Badge variant={closed ? "success" : "outline"} className="shrink-0">
            {status}
          </Badge>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">{month}</h2>
        <p className="text-sm text-pretty text-muted-foreground">
          {closed
            ? `Ghi nhận những đồng nghiệp đạt ${criterion} ngày đúng giờ trong tháng.`
            : `Những đồng nghiệp đang đạt ${criterion} ngày đúng giờ. Danh sách chính thức sau khi chốt tháng.`}
        </p>
      </header>

      <dl className="grid grid-cols-2 divide-x border-y">
        <div className="flex flex-col gap-0.5 px-5 py-3">
          <dt className="text-xs text-muted-foreground">Đạt 💎 Kim cương</dt>
          <dd className="text-xl font-bold tabular-nums">
            {diamondCount} <span className="text-sm font-normal text-muted-foreground">người</span>
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 px-5 py-3">
          <dt className="text-xs text-muted-foreground">{closed ? "Trạng thái" : "Cập nhật đến"}</dt>
          <dd className="text-xl font-bold tabular-nums">{closed ? "Đã cộng điểm" : asOf}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 p-5 pt-4">
        {honorees.length > SEARCH_FROM && (
          <label className="relative block">
            <span className="sr-only">Tìm tên hoặc phòng ban</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setLimit(PAGE)
              }}
              placeholder="Tìm tên hoặc phòng ban"
              className="pl-9"
            />
          </label>
        )}

        {shown.length > 0 ? (
          <ul className="-mx-2 flex flex-col" aria-label={`Người đạt Kim cương — ${month}`}>
            {shown.map((h) => (
              <li
                key={h.userId}
                className={cn("flex items-center gap-3 border-b px-2 py-2.5 last:border-b-0", h.isMe && "rounded-lg border-transparent bg-primary/10")}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary" aria-hidden>
                  {h.initials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] leading-snug font-semibold">{h.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {h.isMe ? "Bạn" : null}
                    {h.isMe && h.unit ? " · " : null}
                    {h.unit?.split(" · ").at(-1)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-2 text-sm text-muted-foreground">
            {q ? "Không tìm thấy tên này." : diamondCount > 0 ? "Những người đạt đều chọn ẩn tên." : "Chưa có ai trong tháng này."}
          </p>
        )}

        {remaining > 0 && (
          <Button variant="outline" className="w-full text-muted-foreground" onClick={() => setLimit((l) => l + PAGE)}>
            Xem thêm {Math.min(PAGE, remaining)} người · còn {remaining}
          </Button>
        )}
        {remaining === 0 && matched.length > PAGE && (
          <Button variant="ghost" size="sm" className="self-start text-muted-foreground" onClick={() => setLimit(PAGE)}>
            Thu gọn
          </Button>
        )}

        {hiddenCount > 0 && honorees.length > 0 && !q && <p className="text-xs text-muted-foreground">Và {hiddenCount} người chọn ẩn tên.</p>}
      </div>
    </section>
  )
}
