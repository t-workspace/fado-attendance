import type { Metadata } from "next"
import Link from "next/link"
import { Wallet } from "lucide-react"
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
 * SCR-006 — Thành tích & ví (UC-007). Số dư, khả dụng, lịch sử (FR-019, API-036); 🔥 chuỗi (FR-016); hộp hôm nay (FR-014).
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
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Wallet className="size-4" aria-hidden /> Số dư điểm
              </p>
              <p className="text-[40px] leading-none font-extrabold tracking-tight text-reward tabular-nums">{formatPoints(wallet.balance)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Khả dụng để đổi quà</p>
              <p className="text-xl font-bold tabular-nums">{formatPoints(wallet.available)}</p>
            </div>
          </div>
          {box && <TodayBox box={box} boxKey={`${user.id}:${today}`} />}
          <Link href="/rewards/solace" className={buttonVariants({ variant: "outline", className: "w-full" })}>
            Đổi quà Solace
          </Link>
        </CardContent>
      </Card>

      <StreakCard streak={streak} today={today} />

      <TierCard view={tier} />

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
