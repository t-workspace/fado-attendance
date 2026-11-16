import type { Metadata } from "next"
import { CircleCheck, FileCheck, FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { AcceptPolicyButton } from "@/features/policy/components/accept-policy-button"
import { AttendanceRulesGuide, RULE_ANCHORS, RulesSection } from "@/features/policy/components/attendance-rules-guide"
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

const screen = EMPLOYEE_SCREENS.policy!
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-005 — Quy tắc, nội quy & điều khoản dữ liệu (UC-002 · FR-024, M12-06). Một trang (PO 16/11 gộp 2 tab): quy tắc chấm
 * và tính công sinh từ giờ làm việc HR đặt (SCR-023) + nội quy đang hiệu lực, "Tôi đã đọc và đồng ý" (API-014). Chưa đồng ý
 * thì không chấm được (BR-021, AC-081, AC-082) — khi đó phần nội quy lên đầu trang.
 */
export default async function PolicyPage() {
  const user = await requireUser()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const [{ policy, acceptedAt, required }, rules] = await Promise.all([policyStatus(db, user.id, today), rulesFor(db, today)])

  const policyBlock = (
    <RulesSection
      id="noi-quy"
      icon={FileCheck}
      title="Nội quy & điều khoản dữ liệu"
      description={policy ? `Phiên bản ${policy.version} · hiệu lực từ ${formatYmd(policy.effectiveFrom, false)}` : undefined}
    >
      {!policy ? (
        <p className="flex items-center gap-3 text-sm text-muted-foreground">
          <FileText className="size-5 shrink-0" aria-hidden /> Công ty chưa ban hành nội quy chấm công.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <PolicyContent contentMd={policy.contentMd} />
          {acceptedAt ? (
            <p className="flex items-center gap-2 border-t pt-3 text-sm text-muted-foreground">
              <CircleCheck className="size-4 text-success" aria-hidden /> Đã đồng ý lúc {formatDateTime(acceptedAt, env.APP_TIMEZONE)}
            </p>
          ) : (
            <div className="flex flex-col gap-2 border-t pt-4">
              <AcceptPolicyButton policyVersionId={policy.id} />
              <p className="text-center text-xs text-muted-foreground">Đồng ý xong là chấm công được. Thắc mắc thì hỏi HR nhé.</p>
            </div>
          )}
        </div>
      )}
    </RulesSection>
  )

  const anchors = required ? [{ id: "noi-quy", label: "Nội quy" }, ...RULE_ANCHORS] : [...RULE_ANCHORS, { id: "noi-quy", label: "Nội quy" }]

  return (
    <>
      <h1 className="text-lg font-bold tracking-tight">{screen.title}</h1>

      {/* Mục lục dính trên cùng — trang dài, chạm là nhảy tới phần cần đọc */}
      <nav aria-label="Mục lục" className="sticky top-0 z-10 -mx-4 -my-2 bg-background/90 px-4 py-2 backdrop-blur">
        <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {anchors.map((a) => (
            <li key={a.id} className="shrink-0">
              <a
                href={`#${a.id}`}
                className="flex h-9 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {a.label}
                {a.id === "noi-quy" && required && <span className="size-2 rounded-full bg-destructive" aria-label="cần đồng ý" />}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {required && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="text-sm">
            Đọc nội quy bên dưới và bấm <b>Tôi đã đọc và đồng ý</b> để bắt đầu chấm công.
          </CardContent>
        </Card>
      )}

      {required && policyBlock}
      <AttendanceRulesGuide rules={rules} timeZone={env.APP_TIMEZONE} />
      {!required && policyBlock}
    </>
  )
}
