import Link from "next/link"
import { Trophy } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { requireUser } from "@/lib/auth"

/**
 * Khu Thành tích (SCR-006, SCR-010, SCR-026, SCR-028): người miễn chấm công không tính điểm (ADR-016 sửa 18/11/2026) —
 * không có ví, chuỗi, hạng, đổi quà; hiện một thẻ giải thích thay cho nội dung.
 */
export default async function RewardsLayout({ children }: LayoutProps<"/rewards">) {
  const user = await requireUser()
  if (!user.attendanceExempt) return children
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Trophy className="size-6" aria-hidden />
        </span>
        <p className="font-semibold">Bạn được miễn chấm công</p>
        <p className="text-sm text-muted-foreground">Tài khoản miễn chấm công không tính điểm, chuỗi 🔥, hạng chuyên cần hay đổi quà.</p>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Về trang chủ
        </Link>
      </CardContent>
    </Card>
  )
}
