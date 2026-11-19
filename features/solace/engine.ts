/**
 * MOD-07 Solace — hàm thuần (BR-029, BR-030). Không gọi database.
 */

/** Phiếu giữ điểm 15 phút (BR-029). */
export const VOUCHER_MINUTES = 15
/** Tối đa 2 món / người / ngày (BR-029, AC-117) — đếm phiếu đang giữ + đã giao trong ngày VN. */
export const DAILY_LIMIT = 2
/** Ngưỡng cảnh báo ngân sách (BR-030, AC-120). */
export const BUDGET_WARN_RATIO = 0.8

/** BR-029 — giá điểm = giá bán ÷ hệ số đ/điểm, làm tròn lên bội số 10 (17.000 đ → 170; 12.500 đ → 130). */
export function pointsFor(priceVnd: number, vndPerPoint: number): number {
  return Math.ceil(priceVnd / vndPerPoint / 10) * 10
}

export type ItemLike = { isAddon: boolean; availability: "AVAILABLE" | "OUT_OF_STOCK"; active: boolean }

/** Có nút đổi không (AC-114): món phụ thu, Tạm hết, đã ẩn → không. */
export function redeemable(i: ItemLike): boolean {
  return i.active && !i.isAddon && i.availability === "AVAILABLE"
}

/** Lý do chặn tạo phiếu (theo thứ tự kiểm); null = được. */
export function redeemError(input: { item: ItemLike; points: number; available: number; usedToday: number }): { code: string; message: string } | null {
  if (!input.item.active || input.item.isAddon) return { code: "ITEM_UNAVAILABLE", message: "Món này không đổi bằng điểm" }
  if (input.item.availability !== "AVAILABLE") return { code: "ITEM_UNAVAILABLE", message: "Món này đang tạm hết" }
  if (input.usedToday >= DAILY_LIMIT) return { code: "DAILY_REDEMPTION_LIMIT", message: `Tối đa ${DAILY_LIMIT} món mỗi ngày` }
  if (input.available < input.points) return { code: "INSUFFICIENT_POINTS", message: "Chưa đủ điểm" }
  return null
}

/** Ticket đổi điểm: tối đa mỗi món / cả Ticket (khớp CHECK `redemption_ticket_lines_qty_check` ≤ 20). */
export const MAX_LINE_QTY = 10
export const MAX_TICKET_QTY = 20

/** Lỗi số lượng của Ticket (danh sách số lượng theo món); null = hợp lệ. */
export function ticketLinesError(quantities: number[]): string | null {
  if (quantities.length === 0) return "Vui lòng chọn ít nhất một món"
  if (quantities.some((q) => !Number.isInteger(q) || q < 1)) return "Số lượng phải là số nguyên từ 1"
  if (quantities.some((q) => q > MAX_LINE_QTY)) return `Mỗi món tối đa ${MAX_LINE_QTY} phần`
  if (quantities.reduce((s, q) => s + q, 0) > MAX_TICKET_QTY) return `Mỗi yêu cầu tối đa ${MAX_TICKET_QTY} phần`
  return null
}

export type BudgetLevel = "NONE" | "OK" | "WARN" | "EXCEEDED"

/** BR-030 — mức dùng ngân sách: ≥ 80% cảnh báo, ≥ 100% vượt. Chưa đặt ngân sách → NONE. */
export function budgetStatus(costVnd: number, budgetVnd: number | null): { pct: number | null; level: BudgetLevel } {
  if (!budgetVnd || budgetVnd <= 0) return { pct: null, level: "NONE" }
  const ratio = costVnd / budgetVnd
  return { pct: Math.round(ratio * 1000) / 10, level: ratio >= 1 ? "EXCEEDED" : ratio >= BUDGET_WARN_RATIO ? "WARN" : "OK" }
}

/** 4100000 → "4.100.000 đ" (STYLE_DESIGN §7). */
export const formatVnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)} đ`
