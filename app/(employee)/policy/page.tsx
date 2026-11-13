import type { Metadata } from "next"
import { CircleCheck, FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { AcceptPolicyButton } from "@/features/policy/components/accept-policy-button"
import { PolicyContent } from "@/features/policy/components/policy-content"
import { policyStatus } from "@/features/policy/policy"
import { formatYmd } from "@/features/attendance/engine/workday"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = EMPLOYEE_SCREENS.policy!
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-005 — Nội quy & điều khoản dữ liệu (UC-002 · FR-024). Đọc phiên bản đang hiệu lực, bấm "Tôi đã đọc và đồng ý"
 * (API-014); đã đồng ý → hiện thời điểm đồng ý. Chưa đồng ý thì không chấm được (BR-021, AC-081, AC-082).
 */
export default async function PolicyPage() {
  const user = await requireUser()
  const { policy, acceptedAt } = await policyStatus(db, user.id, localDate(new Date(), env.APP_TIMEZONE))

  if (!policy) {
    return (
      <>
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
        <Card>
          <CardContent className="flex items-center gap-3 text-sm text-muted-foreground">
            <FileText className="size-5 shrink-0" aria-hidden /> Công ty chưa ban hành nội quy chấm công. Khi có, nội quy sẽ hiện ở đây.
          </CardContent>
        </Card>
      </>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
        <p className="text-sm text-muted-foreground">
          Phiên bản {policy.version} · hiệu lực từ {formatYmd(policy.effectiveFrom, false)}
        </p>
      </div>

      <Card>
        <CardContent>
          <PolicyContent contentMd={policy.contentMd} />
        </CardContent>
      </Card>

      {acceptedAt ? (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <CircleCheck className="size-4 text-success" aria-hidden /> Bạn đã đồng ý lúc {formatDateTime(acceptedAt, env.APP_TIMEZONE)}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <AcceptPolicyButton policyVersionId={policy.id} />
          <p className="text-center text-sm text-muted-foreground">Chưa đồng ý thì chưa chấm công được. Có thắc mắc, bạn liên hệ HR nhé.</p>
        </div>
      )}
    </>
  )
}
