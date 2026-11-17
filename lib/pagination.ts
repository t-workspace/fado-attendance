/**
 * Quy ước phân trang dùng chung (STYLE_DESIGN §6 "Phân trang", SYSTEM_DESIGN §6 — PO 17/11/2026).
 *
 * - Trang hiện tại nằm trên URL `?page=N` (bắt đầu từ 1) → chia sẻ link, nút Back, tải lại đều giữ đúng trang.
 * - Cỡ trang: app nhân viên (mobile) 10 dòng, khu quản lý 20 dòng; bảng công 30 người.
 * - Danh sách đọc từ database: `skip/take` + `count` (`pageWindow`). Danh sách đã tính trong bộ nhớ (lịch công, bảng công,
 *   lọc tại server): `paginate()`.
 * - Trang vượt quá số trang → về trang cuối; giá trị sai → trang 1.
 * - Đổi bộ lọc / tìm kiếm → về trang 1 (link lọc không mang `page`).
 */

export const PAGE_SIZE = { mobile: 10, table: 20, timesheet: 30 } as const

export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number; pages: number }

/** "?page=3" → 3; thiếu / sai / < 1 → 1. Nhận cả mảng (Next.js `searchParams`). */
export function pageParam(v: string | string[] | undefined | null): number {
  const n = Number(Array.isArray(v) ? v[0] : v)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

export const pageCount = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize))

/** Trang hợp lệ cho `total` dòng (vượt → trang cuối). */
export const clampPage = (page: number, total: number, pageSize: number) => Math.min(Math.max(1, page), pageCount(total, pageSize))

/** `skip` / `take` cho truy vấn database của trang `page` (đã kẹp theo `total`). */
export function pageWindow(page: number, total: number, pageSize: number) {
  const p = clampPage(page, total, pageSize)
  return { page: p, skip: (p - 1) * pageSize, take: pageSize }
}

/** Phân trang một mảng đã có sẵn trong bộ nhớ. */
export function paginate<T>(all: readonly T[], page: number, pageSize: number): Paged<T> {
  const p = clampPage(page, all.length, pageSize)
  return { items: all.slice((p - 1) * pageSize, p * pageSize), total: all.length, page: p, pageSize, pages: pageCount(all.length, pageSize) }
}

/** Gói kết quả truy vấn database thành `Paged`. */
export const paged = <T>(items: T[], total: number, page: number, pageSize: number): Paged<T> => ({
  items, total, page: clampPage(page, total, pageSize), pageSize, pages: pageCount(total, pageSize),
})

/** Số trang hiển thị rút gọn: 1 … 4 5 6 … 12 */
export function pageList(page: number, pages: number): (number | "gap")[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1)
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...set].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("gap")
    out.push(p)
  })
  return out
}

/** Link tới trang `page`, giữ nguyên các tham số khác (`base` = đường dẫn, `params` = tham số lọc hiện tại). */
export function pageHref(base: string, params: Record<string, string | undefined | null>, page: number, hash = "") {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v && k !== "page") qs.set(k, v)
  if (page > 1) qs.set("page", String(page))
  const s = qs.toString()
  return `${base}${s ? `?${s}` : ""}${hash}`
}
