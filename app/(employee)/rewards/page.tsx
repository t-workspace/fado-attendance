import type { Metadata } from "next"
import Link from "next/link"
import { BookOpen, ChevronRight, Wallet } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dayRewards } from "@/features/rewards/daily"
import { StreakCard } from "@/features/rewards/components/streak-card"
import { TierCard } from "@/features/rewards/components/tier-card"
import { TodayBox } from "@/features/rewards/components/today-box"
import { WalletHistory } from "@/features/rewards/components/wallet-history"
import { formatPoints } from "@/features/rewards/labels"
import { streakView } from "@/features/rewards/streak"
import { tierView } from "@/features/rewards/tier"
import { getWallet } from "@/features/rewards/wallet"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.rewards!
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-006 — Thành tích & ví (UC-007). Số dư, khả dụng, lịch sử (FR-019, API-036); Chuỗi 🔥 (FR-016); hộp hôm nay (FR-014).
 * Hạng chuyên cần tạm tính + hạng đã chốt tháng trước (FR-017, FR-018). Chỉ dữ liệu của chính mình (BR-032).
 */
export default async function RewardsPage({ searchParams }: PageProps<"/rewards">) {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const page = Number((await searchParams).page) || 1
  const [wallet, streak, todayRewards, tier] = await Promise.all([
    getWallet(db, user, { userId: user.id, page }),
    streakView(db, { userId: user.id, today, timeZone: env.APP_TIMEZONE }),
    dayRewards(db, user.id, today),
    tierView(db, { userId: user.id, today, timeZone: env.APP_TIMEZONE }),
  ])
  const box = todayRewards.box

  return (
    <>
      <h1 className="text-lg font-bold tracking-tight">Thành tích & ví</h1>

      <Card>
        <CardContent className="flex flex-col gap-3">
          {/* PO 17/11: một con số duy nhất (bỏ "Khả dụng" trùng số dư); bên phải là lối vào Quy tắc tính điểm (SCR-028) */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Wallet className="size-4" aria-hidden /> Số dư điểm
              </p>
              <p className="text-[40px] leading-none font-extrabold tracking-tight text-reward tabular-nums">{formatPoints(wallet.balance)}</p>
              {wallet.held > 0 && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Đang giữ {formatPoints(wallet.held)} cho phiếu đổi quà · còn dùng được <b className="text-foreground tabular-nums">{formatPoints(wallet.available)}</b>
                </p>
              )}
            </div>
            <Link
              href="/rewards/rules"
              className="-mr-2 flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-muted"
            >
              <BookOpen className="size-4" aria-hidden /> Quy tắc tính điểm
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
          {box && <TodayBox box={box} boxKey={`${user.id}:${today}`} />}
          {/* PO 17/11: nền trắng viền đậm (rõ là nút, không quá nổi) — viền mặc định quá nhạt trên nền thẻ */}
          <Link
            href="/rewards/solace"
            className={buttonVariants({ variant: "outline", className: "h-11 w-full border-foreground/20! bg-background text-base text-muted-foreground" })}
          >
            Đổi quà Solace
          </Link>
        </CardContent>
      </Card>

      <StreakCard streak={streak} today={today} />

      <TierCard view={tier} />

      {/* FR-051 — lối vào SCR-026 Vinh danh tháng */}
      <Link href="/rewards/honors" className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <Card className="border-reward/30 bg-reward/5 transition-colors hover:bg-reward/10">
          <CardContent className="flex items-center gap-3">
            <span className="text-2xl leading-none" aria-hidden>
              🏆
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Vinh danh tháng</span>
              <span className="block text-xs text-muted-foreground">Những người đạt 💎 Kim cương chuyên cần — không xếp hạng</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </CardContent>
        </Card>
      </Link>

      <Card id="lich-su-diem" className="scroll-mt-4">
        <CardHeader>
          <CardTitle>Lịch sử điểm</CardTitle>
        </CardHeader>
        <CardContent>
          {/* #lich-su-diem — đổi trang vẫn đứng ở khung lịch sử, không nhảy lên đầu */}
          <WalletHistory wallet={wallet} hrefForPage={(p) => `/rewards?page=${p}#lich-su-diem`} timeZone={env.APP_TIMEZONE} />
        </CardContent>
      </Card>
    </>
  )
}
