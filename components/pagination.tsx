import type { ReactNode } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { pageList } from "@/lib/pagination"
import { cn } from "@/lib/utils"

/**
 * Thanh phân trang dùng chung (STYLE_DESIGN §6 "Phân trang"): ‹ 1 … 4 5 6 … 12 › + "21–30 trong 112 {unit}".
 * Mỗi ô là link `?page=N` (giữ bộ lọc qua `href`) — mặc định; danh sách lọc tại trình duyệt (state) truyền `onPage` thay `href`
 * thì ô là nút bấm. Vùng chạm 40px. Một trang → chỉ dòng tổng (hoặc ẩn khi `hideSingle`). Không có hook: dùng được ở server và client.
 */
export function Pagination({
  page,
  pages,
  total,
  pageSize,
  href,
  onPage,
  label,
  unit,
  hideSingle = false,
  className,
}: {
  page: number
  pages: number
  total: number
  pageSize: number
  /** Link tới trang (mặc định — trang nằm trên URL) */
  href?: (page: number) => string
  /** Thay `href` khi trang là state của client component */
  onPage?: (page: number) => void
  /** aria-label của thanh, VD "Trang lịch sử điểm" */
  label: string
  /** Đơn vị đếm, VD "giao dịch", "ngày", "đơn" */
  unit: string
  hideSingle?: boolean
  className?: string
}) {
  if (total === 0) return null
  if (pages <= 1) {
    return hideSingle ? null : <p className={cn("text-center text-xs text-muted-foreground tabular-nums", className)}>{total} {unit}</p>
  }
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  /** Ô tới trang `target`: link (URL) hoặc nút (state) */
  const go = (target: number, props: { className: string; "aria-label": string; "aria-current"?: "page"; disabled?: boolean }, children: ReactNode) =>
    onPage ? (
      <button key={props["aria-label"]} type="button" onClick={() => onPage(target)} disabled={props.disabled} aria-label={props["aria-label"]} aria-current={props["aria-current"]} className={props.className}>
        {children}
      </button>
    ) : (
      <Link
        key={props["aria-label"]}
        href={href ? href(target) : "#"}
        scroll={false}
        aria-label={props["aria-label"]}
        aria-current={props["aria-current"]}
        aria-disabled={props.disabled}
        tabIndex={props.disabled ? -1 : undefined}
        className={props.className}
      >
        {children}
      </Link>
    )
  const arrow = (target: number, disabled: boolean, aria: string, Icon: typeof ChevronLeft) =>
    go(
      target,
      { "aria-label": aria, disabled, className: buttonVariants({ variant: "outline", size: "icon", className: cn("size-10", disabled && "pointer-events-none opacity-40") }) },
      <Icon aria-hidden />,
    )

  return (
    <nav aria-label={label} className={cn("flex flex-col items-center gap-2 border-t pt-3", className)}>
      <div className="flex items-center gap-1.5">
        {arrow(page - 1, page <= 1, "Trang trước", ChevronLeft)}
        {pageList(page, pages).map((p, i) =>
          p === "gap" ? (
            <span key={`gap-${i}`} className="w-6 text-center text-muted-foreground" aria-hidden>
              …
            </span>
          ) : (
            go(
              p,
              {
                "aria-label": `Trang ${p}`,
                "aria-current": p === page ? "page" : undefined,
                className: cn(
                  "flex size-10 items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors",
                  p === page ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                ),
              },
              p,
            )
          ),
        )}
        {arrow(page + 1, page >= pages, "Trang sau", ChevronRight)}
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {from}–{to} trong {total} {unit}
      </p>
    </nav>
  )
}
