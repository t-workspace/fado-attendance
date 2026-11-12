/** Nhãn dùng chung client/server cho MOD-02 (không import code server). */

import type { DayStatus } from "./engine/compute-day"
import type { CalendarKind } from "./engine/workday"

type Variant = "success" | "warning" | "info" | "destructive" | "secondary" | "outline"

/** Trạng thái ngày — thuật ngữ BRD 7.1, badge theo STYLE_DESIGN §3.1. */
export const DAY_STATUS: Record<DayStatus, { label: string; variant: Variant }> = {
  ON_TIME: { label: "Đúng giờ", variant: "success" },
  FULL: { label: "Đủ công", variant: "success" },
  LATE: { label: "Đi muộn", variant: "warning" },
  HALF: { label: "Nửa ngày", variant: "info" },
  SHORT: { label: "Thiếu công", variant: "warning" },
  MISSING_OUT: { label: "Thiếu chấm ra", variant: "warning" },
  ABSENT: { label: "Vắng", variant: "destructive" },
  LEAVE: { label: "Nghỉ phép", variant: "info" },
  LEAVE_HALF: { label: "Nghỉ phép nửa ngày", variant: "info" },
  TRIP: { label: "Công tác", variant: "info" },
  HOLIDAY: { label: "Lễ", variant: "secondary" },
  NEEDS_REVIEW: { label: "Cần HR kiểm tra", variant: "destructive" },
  IN_PROGRESS: { label: "Đang làm", variant: "outline" },
  NOT_CHECKED_IN: { label: "Chưa chấm", variant: "secondary" },
  DAY_OFF: { label: "Ngày nghỉ", variant: "secondary" },
  UPCOMING: { label: "Chưa tới", variant: "secondary" },
}

export const CALENDAR_KIND: Record<CalendarKind, { label: string; variant: Variant }> = {
  HOLIDAY: { label: "Ngày lễ", variant: "secondary" },
  COMPENSATORY_OFF: { label: "Nghỉ bù", variant: "info" },
  MAKEUP_WORKDAY: { label: "Làm bù", variant: "warning" },
}

export const MSG_NOT_WORKDAY = "Hôm nay không phải ngày làm việc"

/** "1 công", "0,5 công" (STYLE_DESIGN §7: dấu phẩy thập phân). */
export function formatCredit(credit: number): string {
  return `${String(credit).replace(".", ",")} công`
}
