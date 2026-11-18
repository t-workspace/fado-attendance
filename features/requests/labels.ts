/** Nhãn hiển thị của đơn (STYLE_DESIGN §3.1: Chờ duyệt · Đã duyệt · Từ chối · Đã hủy = warning · success · destructive · secondary). */

export type BadgeVariant = "warning" | "success" | "destructive" | "secondary"

export const REQUEST_STATUS: Record<"PENDING" | "APPROVED" | "REJECTED" | "CANCELLED", { label: string; variant: BadgeVariant }> = {
  PENDING: { label: "Chờ duyệt", variant: "warning" },
  APPROVED: { label: "Đã duyệt", variant: "success" },
  REJECTED: { label: "Từ chối", variant: "destructive" },
  CANCELLED: { label: "Đã hủy", variant: "secondary" },
}

export const REQUEST_KIND_LABEL = {
  LEAVE: "Nghỉ phép", WFH: "Làm việc tại nhà", TRIP: "Công tác", CORRECTION: "Bù công", OFFDAY: "Làm ngày nghỉ",
} as const

/** Nhãn ngắn cho nút chọn loại đơn trên điện thoại. */
export const REQUEST_KIND_SHORT = { LEAVE: "Nghỉ phép", WFH: "WFH", TRIP: "Công tác", CORRECTION: "Bù công", OFFDAY: "Làm CN/lễ" } as const

/** BR-038 — cách tính ngày làm ngày nghỉ */
export const OFFDAY_MODE_LABEL = { SHIFT: "Tính công", OVERTIME: "Tăng ca" } as const
export const OFFDAY_MODE_HINT = {
  SHIFT: "Làm theo ca / đổi ngày nghỉ: công tính theo buổi như ngày thường (LC).",
  OVERTIME: "Giờ làm thực ghi vào cột tăng ca để HR tính lương tăng ca (TC); không cộng công.",
} as const

export const PART_LABEL = { FULL: "Cả ngày", AM: "Buổi sáng", PM: "Buổi chiều" } as const

/** Dùng trong câu: "WFH cả ngày", "WFH buổi sáng". */
export const WFH_PART_LABEL = { FULL: "cả ngày", AM: "buổi sáng", PM: "buổi chiều" } as const

/** Q-06 chưa chốt — tạm theo A-55. */
export const LEAVE_TYPE_LABEL = { ANNUAL: "Phép năm", SICK: "Nghỉ ốm", UNPAID: "Không lương", OTHER: "Khác" } as const
