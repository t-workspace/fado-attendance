import { CalendarOff, House } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatYmd } from "@/features/attendance/engine/workday"
import { formatDateTime } from "@/lib/format"
import { LEAVE_TYPE_LABEL, PART_LABEL, REQUEST_KIND_LABEL, REQUEST_STATUS } from "../labels"
import type { RequestItem } from "../requests"

/** "Thứ 2, 16/11/2026" hoặc "16/11/2026 → 20/11/2026". */
export function requestDates(r: Pick<RequestItem, "fromDate" | "toDate">) {
  return r.fromDate === r.toDate ? formatYmd(r.fromDate) : `${formatYmd(r.fromDate, false)} → ${formatYmd(r.toDate, false)}`
}

/** Một dòng đơn (SCR-008, SCR-012): loại, ngày, buổi, trạng thái; đơn đã xử lý hiện người duyệt, thời điểm, ghi chú (STYLE_DESIGN §6). */
export function RequestSummary({ r, timeZone, showUser, actions }: { r: RequestItem; timeZone: string; showUser?: boolean; actions?: React.ReactNode }) {
  const s = REQUEST_STATUS[r.status]
  const Icon = r.kind === "WFH" ? House : CalendarOff
  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {showUser && <span className="font-medium">{r.user.fullName}</span>}
            <span className={showUser ? "text-sm" : "font-medium"}>
              {REQUEST_KIND_LABEL[r.kind]}
              {r.kind === "LEAVE" && r.leaveType ? ` · ${LEAVE_TYPE_LABEL[r.leaveType]}` : ""}
            </span>
            <Badge variant={s.variant}>{s.label}</Badge>
          </div>
          <span className="text-sm">
            {requestDates(r)} · {PART_LABEL[r.part]}
          </span>
          <span className="text-[13px] break-words text-muted-foreground">{r.reason}</span>
          <span className="text-xs text-muted-foreground">
            Gửi {formatDateTime(r.createdAt, timeZone)}
            {r.reviewedAt && <> · {r.status === "APPROVED" ? "duyệt" : "từ chối"} {formatDateTime(r.reviewedAt, timeZone)}{r.reviewedBy ? ` bởi ${r.reviewedBy}` : ""}</>}
          </span>
          {r.reviewNote && <span className="text-[13px] text-muted-foreground">Ghi chú HR: {r.reviewNote}</span>}
        </div>
      </div>
      {actions}
    </div>
  )
}
