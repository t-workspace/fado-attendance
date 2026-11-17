"use client"

import { Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { TIERS, type TierLevel } from "../engine/tier"
import { formatPoints, TIER_LABEL } from "../labels"

type TierRule = { minRate: number; maxCorrections: number | null; points: number }

const percent = (r: number) => `${Math.round(r * 100)}%`

/**
 * FR-017 — quy cách xét hạng chuyên cần, mở từ nút (i) trên thẻ hạng (PO 16/11: thẻ gọn, chi tiết để trong sheet).
 * Số liệu lấy từ bộ quy tắc điểm đang áp dụng — đổi cấu hình là nội dung đổi theo.
 */
export function TierRulesSheet({ tiers, minDays, noAbsence }: { tiers: Record<TierLevel, TierRule>; minDays: number; noAbsence: boolean }) {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Cách xét chuyên cần tháng" className="-my-2 -mr-2 size-10 rounded-full text-muted-foreground" />}>
        <Info aria-hidden />
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-[480px] rounded-t-2xl pb-6">
        <SheetHeader>
          <SheetTitle className="text-lg">Chuyên cần tháng</SheetTitle>
          <SheetDescription>% đúng giờ = ngày Đúng giờ / ngày phải đi làm trong tháng. Khác với Chuỗi 🔥 (đếm ngày liên tiếp).</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4">
          <ul className="flex flex-col divide-y rounded-xl border">
            {TIERS.map((t) => {
              const r = tiers[t]
              const extra = r.maxCorrections === null ? null : r.maxCorrections === 0 ? "không bù công" : `≤ ${r.maxCorrections} bù công`
              return (
                <li key={t} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <p className="font-semibold">{TIER_LABEL[t]}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.minRate >= 1 ? "100% ngày Đúng giờ" : `≥ ${percent(r.minRate)} ngày Đúng giờ`}
                      {extra && ` · ${extra}`}
                    </p>
                  </div>
                  <span className="font-bold text-reward tabular-nums">+{formatPoints(r.points)}</span>
                </li>
              )
            })}
          </ul>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
            {noAbsence && <li>Không có ngày vắng (V) trong tháng.</li>}
            <li>Ít nhất {minDays} ngày phải đi làm.</li>
            <li>Nghỉ phép, công tác, WFH, lễ, ngày sự cố không tính vào ngày phải đi làm.</li>
            <li>Điểm cộng vào ví khi chốt tháng.</li>
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}
