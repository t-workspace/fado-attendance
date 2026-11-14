import type { Metadata } from "next"
import Link from "next/link"
import { CircleCheck, FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { AcceptPolicyButton } from "@/features/policy/components/accept-policy-button"
import { AttendanceRulesGuide } from "@/features/policy/components/attendance-rules-guide"
import { PolicyContent } from "@/features/policy/components/policy-content"
import { policyStatus } from "@/features/policy/policy"
import { formatYmd } from "@/features/attendance/engine/workday"
import { rulesFor } from "@/features/attendance/work-rules"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"
import { localDate } from "@/lib/time"
import { cn } from "@/lib/utils"

const screen = EMPLOYEE_SCREENS.policy!
export const metadata: Metadata = { title: screen.title }

const TABS = [
  { key: "rules", label: "Quy tắc chấm công" },
  { key: "policy", label: "Nội quy & dữ liệu" },
] as const

/**
 * SCR-005 — Nội quy & điều khoản dữ liệu (UC-002 · FR-024) + tab "Quy tắc chấm công" (M12-06): quy tắc chấm và tính công
 * sinh từ giờ làm việc HR đặt (SCR-023). Tab Nội quy: đọc phiên bản đang hiệu lực, "Tôi đã đọc và đồng ý" (API-014);
 * chưa đồng ý thì không chấm được (BR-021, AC-081, AC-082) — khi đó mở thẳng tab Nội quy.
 */
export default async function PolicyPage({ searchParams }: PageProps<"/policy">) {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const [{ policy, acceptedAt, required }, rules, sp] = await Promise.all([policyStatus(db, user.id, today), rulesFor(db, today), searchParams])
  const asked = typeof sp.tab === "string" ? sp.tab : null
  const tab = asked === "rules" || asked === "policy" ? asked : required ? "policy" : "rules"

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>
        <p className="text-sm text-muted-foreground">Cách chấm công, cách tính công và điều khoản dữ liệu của Fado.</p>
      </div>

      <nav className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" aria-label="Chọn mục">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/policy?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn(
              "flex h-10 items-center justify-center rounded-lg text-sm font-medium text-muted-foreground transition-colors",
              tab === t.key && "bg-background text-foreground shadow-sm",
            )}
          >
            {t.label}
            {t.key === "policy" && required && <span className="ml-1.5 size-2 rounded-full bg-destructive" aria-label="cần đồng ý" />}
          </Link>
        ))}
      </nav>

      {tab === "rules" ? (
        <AttendanceRulesGuide rules={rules} timeZone={env.APP_TIMEZONE} />
      ) : !policy ? (
        <Card>
          <CardContent className="flex items-center gap-3 text-sm text-muted-foreground">
            <FileText className="size-5 shrink-0" aria-hidden /> Công ty chưa ban hành nội quy chấm công. Khi có, nội quy sẽ hiện ở đây.
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Phiên bản {policy.version} · hiệu lực từ {formatYmd(policy.effectiveFrom, false)}
          </p>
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
      )}
    </>
  )
}
