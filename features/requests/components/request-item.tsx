import { CalendarClock, CalendarOff, ClockAlert, House, Plane } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatYmd } from "@/features/attendance/engine/workday"
import { formatDateTime } from "@/lib/format"
import { localTime } from "@/lib/time"
import { LEAVE_TYPE_LABEL, OFFDAY_MODE_LABEL, PART_LABEL, REQUEST_KIND_LABEL, REQUEST_STATUS } from "../labels"
import type { RequestItem } from "../requests"

const ICON = { LEAVE: CalendarOff, WFH: House, TRIP: Plane, CORRECTION: ClockAlert, OFFDAY: CalendarClock } as const

/** "Thứ 2, 16/11/2026" hoặc "16/11/2026 → 20/11/2026". */
export function requestDates(r: Pick<RequestItem, "fromDate" | "toDate">) {
  return r.fromDate === r.toDate ? formatYmd(r.fromDate) : `${formatYmd(r.fromDate, false)} → ${formatYmd(r.toDate, false)}`
}

/** Dòng phụ theo loại: buổi (nghỉ / WFH), nơi đến (công tác), giờ đề nghị (bù công). */
function detailOf(r: RequestItem, timeZone: string) {
  if (r.kind === "TRIP") return r.destination ? `Đến: ${r.destination}` : null
  if (r.kind === "OFFDAY") return r.offdayMode ? OFFDAY_MODE_LABEL[r.offdayMode] : null
  if (r.kind === "CORRECTION") {
    const parts = [r.requestedInAt && `vào ${localTime(r.requestedInAt, timeZone)}`, r.requestedOutAt && `ra ${localTime(r.requestedOutAt, timeZone)}`]
    return `Đề nghị ${parts.filter(Boolean).join(" · ")}`
  }
  return PART_LABEL[r.part]
}

/** Một dòng đơn (SCR-008, SCR-012): loại, ngày, chi tiết, trạng thái; đơn đã xử lý hiện người duyệt, thời điểm, ghi chú (STYLE_DESIGN §9.3). */
export function RequestSummary({ r, timeZone, showUser, actions }: { r: RequestItem; timeZone: string; showUser?: boolean; actions?: React.ReactNode }) {
  const s = REQUEST_STATUS[r.status]
  const Icon = ICON[r.kind]
  const detail = detailOf(r, timeZone)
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
            {requestDates(r)}
            {detail ? ` · ${detail}` : ""}
          </span>
          <span className="text-[13px] break-words text-muted-foreground">
            {r.kind === "TRIP" ? "Mục đích: " : ""}
            {r.reason}
          </span>
          <span className="text-xs text-muted-foreground">
            Gửi {formatDateTime(r.createdAt, timeZone)}
            {r.reviewedAt && <> · {r.status === "APPROVED" ? "duyệt" : "từ chối"} {formatDateTime(r.reviewedAt, timeZone)}{r.reviewedBy ? ` bởi ${r.reviewedBy}` : ""}</>}
          </span>
          {r.reviewNote && <span className="text-[13px] text-muted-foreground">Ghi chú người duyệt: {r.reviewNote}</span>}
        </div>
      </div>
      {actions}
    </div>
  )
}
