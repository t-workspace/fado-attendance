import type { Metadata } from "next"
import Link from "next/link"
import { Gift, Trophy, Wallet } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dayRewards } from "@/features/rewards/daily"
import { StreakCard } from "@/features/rewards/components/streak-card"
import { WalletHistory } from "@/features/rewards/components/wallet-history"
import { BOX_STATUS, BOX_TIER, formatPoints } from "@/features/rewards/labels"
import { streakView } from "@/features/rewards/streak"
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
 * Hạng chuyên cần tạm tính thêm ở M5-01 (FR-017). Chỉ dữ liệu của chính mình (BR-032).
 */
export default async function RewardsPage({ searchParams }: PageProps<"/rewards">) {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const page = Number((await searchParams).page) || 1
  const [wallet, streak, todayRewards] = await Promise.all([
    getWallet(db, user, { userId: user.id, page }),
    streakView(db, { userId: user.id, today, timeZone: env.APP_TIMEZONE }),
    dayRewards(db, user.id, today),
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
          {box && (
            <p className="flex items-center gap-1.5 text-sm">
              <Gift className="size-4 text-reward" aria-hidden />
              Hôm nay: hộp {BOX_TIER[box.tier]} <b className="text-reward tabular-nums">+{formatPoints(box.points)}</b> · {BOX_STATUS[box.status]}
            </p>
          )}
          <Link href="/rewards/solace" className={buttonVariants({ variant: "outline", className: "w-full" })}>
            Đổi quà Solace
          </Link>
        </CardContent>
      </Card>

      <StreakCard streak={streak} today={today} />

      <Card>
        <CardContent className="flex items-center gap-3 text-sm text-muted-foreground">
          <Trophy className="size-5 text-reward" aria-hidden />
          Hạng chuyên cần tháng (💎 Kim cương, 🥇 Vàng, 🥈 Bạc) sẽ hiện ở đây — sắp có.
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lịch sử điểm</CardTitle>
        </CardHeader>
        <CardContent>
          <WalletHistory wallet={wallet} hrefForPage={(p) => `/rewards?page=${p}`} timeZone={env.APP_TIMEZONE} />
        </CardContent>
      </Card>
    </>
  )
}
