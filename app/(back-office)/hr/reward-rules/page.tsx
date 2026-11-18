import type { Metadata } from "next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { addDays } from "@/features/attendance/engine/workday"
import { BoxRulesForm } from "@/features/rewards/components/box-rules-form"
import { RuleSetSummary } from "@/features/rewards/components/rule-set-card"
import { currentRuleSets } from "@/features/rewards/rules"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = findBackOfficeScreen("/hr/reward-rules")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-029 — HR: Cấu hình điểm (FR-020, PER-024 `reward_rules.manage`; PO 18/11/2026 — HR đảm nhiệm, Admin không). Hộp quà ngẫu nhiên
 * +5 → +100 (trúng số hiếm); mỗi lần lưu là một phiên bản mới, hiệu lực từ ngày mai trở đi (ADR-009). Ngân sách quà ở SCR-017.
 */
export default async function RewardRulesPage() {
  await requirePermission("reward_rules.manage")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const rules = await currentRuleSets(db, today)
  // Sửa tiếp từ phiên bản mới nhất (đã hẹn trước) nếu có, không thì từ bản đang áp dụng
  const base = rules.upcoming.at(-1) ?? rules.current

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">
          Mỗi lần chấm vào đầu ngày, nhân viên mở một hộp quà ngẫu nhiên. Đổi bảng điểm ở đây — hệ thống kiểm giới hạn trước khi lưu,
          áp dụng từ ngày bạn chọn (sớm nhất là ngày mai), ngày đã qua giữ nguyên.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hộp quà ngẫu nhiên</CardTitle>
          <CardDescription>Điểm thấp nhất +5 hoặc +10; cao nhất 50 – 100 là &ldquo;trúng số&rdquo;, tỉ lệ hiếm.</CardDescription>
        </CardHeader>
        <CardContent>
          {base ? (
            <BoxRulesForm base={base.config} tomorrow={addDays(today, 1)} />
          ) : (
            <p className="text-sm text-destructive">Chưa có quy tắc điểm nào trong hệ thống.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quy tắc đang áp dụng</CardTitle>
          <CardDescription>Chuỗi 🔥, dư công, chuyên cần tháng, trần điểm — chỉ xem.</CardDescription>
        </CardHeader>
        <CardContent>
          <RuleSetSummary current={rules.current} upcoming={rules.upcoming} />
        </CardContent>
      </Card>
    </div>
  )
}
