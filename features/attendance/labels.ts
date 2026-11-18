/** Nhãn dùng chung client/server cho MOD-02 (không import code server). */

import type { DayStatus } from "./engine/compute-day"
import type { CalendarKind } from "./engine/workday"

type Variant = "success" | "warning" | "info" | "destructive" | "secondary" | "outline"

/** Trạng thái ngày — thuật ngữ BRD 7.1, badge theo STYLE_DESIGN §3.1. */
export const DAY_STATUS: Record<DayStatus, { label: string; variant: Variant }> = {
  ON_TIME: { label: "Đúng giờ", variant: "success" },
  FULL: { label: "Đủ công", variant: "success" },
  LATE: { label: "Đi muộn", variant: "warning" },
  EARLY_LEAVE: { label: "Về sớm", variant: "warning" },
  HALF: { label: "Nửa ngày", variant: "info" },
  SHORT: { label: "Thiếu công", variant: "warning" },
  MISSING_OUT: { label: "Thiếu chấm ra", variant: "warning" },
  ABSENT: { label: "Vắng", variant: "destructive" },
  LEAVE: { label: "Nghỉ phép", variant: "info" },
  LEAVE_HALF: { label: "Nghỉ phép nửa ngày", variant: "info" },
  TRIP: { label: "Công tác", variant: "info" },
  WFH: { label: "Làm việc tại nhà", variant: "info" },
  WFH_HALF: { label: "Làm tại nhà nửa ngày", variant: "info" },
  HOLIDAY: { label: "Lễ", variant: "secondary" },
  OFFDAY_SHIFT: { label: "Làm ngày nghỉ", variant: "info" },
  OFFDAY_OT: { label: "Tăng ca ngày nghỉ", variant: "info" },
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

/** Nền ô ký hiệu trong lịch / bảng công theo màu trạng thái (STYLE_DESIGN §3.1, §9.4). */
export const CELL_TONE: Record<Variant, string> = {
  success: "bg-success/15",
  warning: "bg-warning/15",
  info: "bg-info/10",
  destructive: "bg-destructive/10 text-destructive",
  secondary: "text-muted-foreground",
  outline: "",
}

/** Chú giải ký hiệu PROPOSAL Phụ lục A.13. */
export const SYMBOL_LEGEND = [
  ["X", "Đủ công"],
  ["M", "Đi muộn hoặc về sớm, vẫn đủ công"],
  ["½", "Nửa ngày (có mặt một buổi)"],
  ["P / P½", "Nghỉ phép cả / nửa ngày"],
  ["CT", "Công tác (không chấm, ghi đủ giờ làm)"],
  ["WFH / WFH½", "Làm việc tại nhà cả / nửa ngày (không chấm buổi WFH)"],
  ["L", "Lễ, nghỉ bù"],
  ["LC / TC", "Làm ngày nghỉ có đơn: tính công / tăng ca"],
  ["V", "Vắng / thiếu công"],
  ["·BC ·SC", "Bù công · sự cố"],
] as const
