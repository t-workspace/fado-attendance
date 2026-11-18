"use client"

import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { saveRewardRuleSet } from "../actions"
import { BOX_BAND, checkBoxBand, checkRules, expectedBoxPoints, HARD_LIMITS, WEIGHT_TOTAL, type RewardConfig } from "../engine/rules"
import { BOX_TIER } from "../labels"

type Tier = RewardConfig["boxTiers"][number]
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",")

/**
 * SCR-029 — HR cấu hình hộp quà ngẫu nhiên (FR-020, PO 18/11/2026): mỗi loại hộp có điểm thấp nhất / cao nhất và tỉ lệ (%).
 * Thấp nhất +5 (hoặc +10), trúng số +50 → +100 với tỉ lệ hiếm (≤ 1%). Kiểm ngay trên form bằng cùng hàm server dùng
 * (`checkRules` + `checkBoxBand`); lưu = phiên bản mới, hiệu lực từ ngày chọn (≥ ngày mai — không áp dụng ngược, ADR-009).
 */
export function BoxRulesForm({ base, tomorrow }: { base: RewardConfig; tomorrow: string }) {
  const [tiers, setTiers] = useState<Tier[]>(base.boxTiers)
  const [monthlyBoxCap, setCap] = useState(base.monthlyBoxCap)
  const [perUser, setPerUser] = useState(base.jackpot.perUser)
  const [perCompany, setPerCompany] = useState(base.jackpot.perCompany)
  const [effectiveFrom, setFrom] = useState(tomorrow)
  const [pending, start] = useTransition()

  const config: RewardConfig = useMemo(
    () => ({ ...base, boxTiers: tiers, monthlyBoxCap, jackpot: { perUser, perCompany } }),
    [base, tiers, monthlyBoxCap, perUser, perCompany],
  )
  const total = tiers.reduce((s, t) => s + t.weight, 0)
  const error = checkRules(config) ?? checkBoxBand(config)
  const set = (i: number, patch: Partial<Tier>) => setTiers((cur) => cur.map((t, j) => (j === i ? { ...t, ...patch } : t)))
  const num = (v: string) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (error) return
        start(async () => {
          const r = await saveRewardRuleSet({ config, effectiveFrom })
          if (r.ok) toast.success(`Đã lưu phiên bản ${r.data.version}, hiệu lực từ ${r.data.effectiveFrom.split("-").reverse().join("/")}`)
          else toast.error(r.error.message)
        })
      }}
    >
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Loại hộp</th>
              <th className="px-3 py-2 font-medium">Điểm thấp nhất</th>
              <th className="px-3 py-2 font-medium">Điểm cao nhất</th>
              <th className="px-3 py-2 font-medium">Tỉ lệ (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tiers.map((t, i) => (
              <tr key={t.tier}>
                <td className="px-3 py-2 font-medium">{BOX_TIER[t.tier]}</td>
                <td className="px-3 py-2">
                  <Input aria-label={`${BOX_TIER[t.tier]} — điểm thấp nhất`} type="number" min={BOX_BAND.floor} value={t.min} onChange={(e) => set(i, { min: num(e.target.value) })} className="h-9 w-24" />
                </td>
                <td className="px-3 py-2">
                  <Input aria-label={`${BOX_TIER[t.tier]} — điểm cao nhất`} type="number" min={t.min} value={t.max} onChange={(e) => set(i, { max: num(e.target.value) })} className="h-9 w-24" />
                </td>
                <td className="px-3 py-2">
                  <Input
                    aria-label={`${BOX_TIER[t.tier]} — tỉ lệ phần trăm`} type="number" step="0.01" min={0} max={100}
                    value={t.weight / 100} onChange={(e) => set(i, { weight: Math.round(Number(e.target.value) * 100) || 0 })} className="h-9 w-24"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rr-cap">Trần điểm hộp / tháng</Label>
          <Input id="rr-cap" type="number" min={0} max={HARD_LIMITS.monthlyBoxCap} value={monthlyBoxCap} onChange={(e) => setCap(num(e.target.value))} className="h-9" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rr-pu">Trúng số / người / tháng</Label>
          <Input id="rr-pu" type="number" min={0} max={HARD_LIMITS.jackpotPerUser} value={perUser} onChange={(e) => setPerUser(num(e.target.value))} className="h-9" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rr-pc">Trúng số / công ty / tháng</Label>
          <Input id="rr-pc" type="number" min={0} max={HARD_LIMITS.jackpotPerCompany} value={perCompany} onChange={(e) => setPerCompany(num(e.target.value))} className="h-9" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rr-from">Hiệu lực từ</Label>
          <Input id="rr-from" type="date" min={tomorrow} value={effectiveFrom} onChange={(e) => setFrom(e.target.value)} className="h-9" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className={total === WEIGHT_TOTAL ? "text-muted-foreground" : "text-destructive"}>Tổng tỉ lệ: {fmt(total / 100)}% (phải đúng 100%)</span>
        <span className="text-muted-foreground">
          Kỳ vọng ≈ {fmt(expectedBoxPoints(config))} điểm / ngày (giới hạn ≤ {HARD_LIMITS.expectedBoxPerDay}) · ≈ {fmt(expectedBoxPoints(config) * 26)} điểm / 26 ngày công
        </span>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">
        Quy định: hộp thấp nhất bắt đầu từ +{BOX_BAND.floor} đến +{BOX_BAND.lowestMinCeil}; một lần quay thường ≤ {HARD_LIMITS.boxSinglePoints}; Trúng số từ
        +{BOX_BAND.jackpotMin} đến +{HARD_LIMITS.jackpotPoints}, tỉ lệ ≤ {BOX_BAND.jackpotMaxWeight / 100}%. Ngày đã qua giữ nguyên điểm cũ.
      </p>
      <div>
        <Button type="submit" disabled={!!error || pending}>{pending ? "Đang lưu…" : "Lưu phiên bản mới"}</Button>
      </div>
    </form>
  )
}
