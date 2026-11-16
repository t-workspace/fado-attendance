import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DeleteScheduleButton, WorkScheduleForm } from "@/features/attendance/components/work-schedule-form"
import { WorkDayTimeline } from "@/features/attendance/components/work-day-timeline"
import { formatHm } from "@/features/attendance/engine/work-minutes"
import { formatYmd } from "@/features/attendance/engine/workday"
import { rulesAt, workSchedules } from "@/features/attendance/work-rules"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate } from "@/lib/time"

const screen = findBackOfficeScreen("/hr/work-schedule")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-023 — Giờ làm việc (M12-02, PO 14/11): HR đặt khung chấm, giờ vào / về, hạn vào muộn, nghỉ trưa theo ngày áp dụng.
 * Ngày D dùng bộ có ngày áp dụng gần nhất ≤ D — đổi giờ không tính lại ngày cũ (ADR-007).
 */
export default async function WorkSchedulePage() {
  await requirePermission("schedule.manage")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const rows = await workSchedules(db)
  const current = rulesAt(rows, today)
  const activeId = [...rows].reverse().find((r) => r.effectiveFrom <= today)?.id

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">
          Khung chấm là lúc nhân viên được bấm Chấm; giờ vào / giờ về là giờ làm theo quy định. Nhân viên thấy các mốc này ở trang Chấm công
          và mục Quy tắc chấm công.
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Đặt giờ làm việc</CardTitle>
            <CardDescription>Đang áp dụng hôm nay: giờ làm {formatHm(current.workStart)}–{formatHm(current.workEnd)}, chấm {formatHm(current.checkOpen)}–{formatHm(current.checkClose)}.</CardDescription>
          </CardHeader>
          <CardContent>
            <WorkScheduleForm current={current} today={today} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lịch sử giờ làm việc</CardTitle>
            <CardDescription>Mới nhất ở trên. Bộ chưa tới ngày áp dụng xoá được.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {[...rows].reverse().map((r) => (
              <div key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">Từ {formatYmd(r.effectiveFrom)}</p>
                  {r.id === activeId ? (
                    <Badge variant="success">Đang áp dụng</Badge>
                  ) : r.effectiveFrom > today ? (
                    <div className="flex items-center gap-1">
                      <Badge variant="info">Sắp áp dụng</Badge>
                      <DeleteScheduleButton id={r.id} />
                    </div>
                  ) : (
                    <Badge variant="secondary">Đã thay</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Làm {formatHm(r.workStart)}–{formatHm(r.workEnd)} · trưa {formatHm(r.lunchStart)}–{formatHm(r.lunchEnd)} · muộn tới {formatHm(r.lateLimit)} · chấm{" "}
                  {formatHm(r.checkOpen)}–{formatHm(r.checkClose)}
                </p>
                {r.note && <p className="text-sm">{r.note}</p>}
                <p className="text-xs text-muted-foreground">
                  {r.createdByName ? `${r.createdByName} · ` : ""}
                  {formatDateTime(r.createdAt, env.APP_TIMEZONE)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Một ngày công hôm nay</CardTitle>
        </CardHeader>
        <CardContent>
          <WorkDayTimeline rules={current} />
        </CardContent>
      </Card>
    </div>
  )
}
