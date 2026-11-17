import type { Metadata } from "next"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { ChevronLeft, ChevronRight, Clock, Flame, Gift, ShieldCheck, Store, Trophy } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { minDaysFor, TIERS } from "@/features/rewards/engine/tier"
import { monthEnd, monthStart } from "@/features/attendance/engine/workday"
import { BOX_TIER, formatPoints, TIER_LABEL } from "@/features/rewards/labels"
import { ruleSetFor } from "@/features/rewards/rules"
import { DAILY_LIMIT, VOUCHER_MINUTES } from "@/features/solace/engine"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.pointRules!
export const metadata: Metadata = { title: screen.title }

const pct = (weight: number) => `${String(weight / 100).replace(".", ",")}%`
/** Ngưỡng dư công "≥ 61 phút" → "Hơn 1 giờ" (minMinutes − 1) */
function overLabel(minMinutes: number) {
  const m = minMinutes - 1
  if (m < 60) return `Hơn ${m} phút`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `Hơn ${h} giờ ${r} phút` : `Hơn ${h} giờ`
}

type Row = { label: string; value: string; hint?: string }

function Section({ icon: Icon, title, lead, rows, note }: { icon: LucideIcon; title: string; lead: string; rows: Row[]; note?: string }) {
  return (
    <Card className="gap-3">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden>
            <Icon className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{lead}</p>
          </div>
        </div>
        <dl className="flex flex-col divide-y rounded-xl border">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3 px-3 py-2">
              <dt className="min-w-0 text-sm">
                {r.label}
                {r.hint && <span className="text-muted-foreground"> · {r.hint}</span>}
              </dt>
              <dd className="shrink-0 text-sm font-semibold tabular-nums">{r.value}</dd>
            </div>
          ))}
        </dl>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  )
}

/**
 * SCR-028 — Quy tắc tính điểm cho nhân viên (FR-014 → FR-018, FR-020, FR-040; PO 17/11: thay ô "Khả dụng" trùng số dư bằng lối
 * vào trang này). Số liệu đọc từ bộ quy tắc điểm đang áp dụng hôm nay (`ruleSetFor`) — Admin đổi cấu hình là trang đổi theo.
 * Ít chữ: mỗi nguồn điểm một thẻ = một câu + bảng mức điểm + một dòng lưu ý.
 */
export default async function PointRulesPage() {
  await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  // Chuyên cần tháng xét theo quy tắc hiệu lực ngày cuối tháng (như khi chốt, như thẻ ở SCR-006) — có thể là bản đã hẹn
  const [c, monthRules] = await Promise.all([ruleSetFor(db, today).then((r) => r.config), ruleSetFor(db, monthEnd(today)).then((r) => r.config)])
  const plus = (n: number) => `+${formatPoints(n)}`

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/rewards" className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Về Thành tích">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">
        Điểm cộng vào ví, dùng đổi đồ ăn uống ở Solace · 1 điểm ≈ {formatPoints(c.pointValueVnd)} đ
      </p>

      <Section
        icon={Gift}
        title="Hộp quà mỗi ngày"
        lead="Mỗi lần chấm vào ngày làm việc được mở một hộp."
        rows={c.boxTiers.map((t) => ({ label: BOX_TIER[t.tier], hint: pct(t.weight), value: plus(t.min) + (t.max > t.min ? `–${t.max}` : "") }))}
        note={`Tối đa ${formatPoints(c.monthlyBoxCap)} điểm hộp mỗi tháng. Không chụp selfie thì không có hộp.`}
      />

      <Section
        icon={Clock}
        title="Dư công"
        lead="Làm quá 8 tiếng trong ngày."
        rows={c.overtimeBrackets.map((b) => ({ label: overLabel(b.minMinutes), value: plus(b.points) }))}
        note={`Tối đa ${c.overtimeDailyCap} điểm/ngày, ${formatPoints(c.overtimeMonthlyCap)} điểm/tháng. Ngày bù công không tính.`}
      />

      <Section
        icon={Flame}
        title="Chuỗi 🔥"
        lead={c.streakDailyPoints > 0 ? `Đúng giờ ${c.streakStartDays} ngày liên tiếp là bắt đầu chuỗi — mỗi ngày đều được cộng.` : "Đến đúng giờ nhiều ngày liên tiếp."}
        rows={[
          ...(c.streakDailyPoints > 0 ? [{ label: `Mỗi ngày, từ ngày thứ ${c.streakStartDays}`, value: plus(c.streakDailyPoints) }] : []),
          ...c.streakMilestones.map((m) => ({ label: `Mốc ${m.days} ngày`, hint: c.streakDailyPoints > 0 ? "thưởng thêm" : undefined, value: plus(m.points) })),
        ]}
        note={`Mốc lặp lại sau mỗi ${c.streakCycle} ngày. Trễ một ngày là chuỗi về 0. Nghỉ phép, lễ, công tác không làm đứt chuỗi.`}
      />

      <Section
        icon={Trophy}
        title="Chuyên cần tháng"
        lead="Theo % ngày đúng giờ cả tháng (không cần liên tiếp), cộng một lần khi chốt tháng."
        rows={TIERS.map((t) => {
          const r = monthRules.tiers[t]
          return { label: TIER_LABEL[t], hint: r.minRate >= 1 ? "100% đúng giờ" : `≥ ${Math.round(r.minRate * 100)}% đúng giờ`, value: plus(r.points) }
        })}
        note={`Cần ít nhất ${minDaysFor(monthStart(today), monthRules)} ngày phải đi làm trong tháng${monthRules.tierNoAbsence ? " và không có ngày vắng" : ""}. Đạt 💎 Kim cương được vinh danh.`}
      />

      <Section
        icon={Store}
        title="Đổi quà Solace"
        lead="Chọn món trong app, đưa mã QR cho quầy."
        rows={[
          { label: "Giá trị", value: `1 điểm ≈ ${formatPoints(c.pointValueVnd)} đ` },
          { label: "Mỗi ngày", value: `Tối đa ${DAILY_LIMIT} món` },
          { label: "Phiếu giữ điểm", value: `${VOUCHER_MINUTES} phút` },
        ]}
      />

      <Section
        icon={ShieldCheck}
        title="Giới hạn chung"
        lead="Để quỹ quà công bằng và bền vững."
        rows={[{ label: "Tổng mọi nguồn", value: `${formatPoints(c.totalMonthlyCap)} điểm/tháng` }]}
        note="Điểm không đổi ra tiền mặt, không chuyển cho người khác."
      />

      <Link href="/rewards/solace" className="flex items-center justify-center gap-1 py-2 text-sm font-medium text-primary">
        Xem danh mục đổi quà <ChevronRight className="size-4" aria-hidden />
      </Link>
    </>
  )
}
