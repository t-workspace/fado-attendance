import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { formatYmd } from "@/features/attendance/engine/workday"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { pointSourceLabel, signedPoints } from "../labels"
import type { Wallet } from "../wallet"

/** Số trang hiện trên thanh phân trang: đầu, cuối, quanh trang hiện tại; chỗ trống thành "…" */
function pageList(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("gap")
    out.push(p)
  })
  return out
}

/** FR-019 — lịch sử ví: nguồn, ngày công, lý do (nếu có), số điểm ± (AC-067). Phân trang 10 dòng, số trang rút gọn. */
export function WalletHistory({ wallet, hrefForPage, timeZone }: { wallet: Wallet; hrefForPage: (page: number) => string; timeZone: string }) {
  if (wallet.total === 0) {
    return <p className="text-sm text-muted-foreground">Chưa có điểm nào. Chấm vào đúng giờ để mở hộp điểm đầu tiên nhé!</p>
  }
  const from = (wallet.page - 1) * wallet.pageSize + 1
  const to = Math.min(wallet.total, wallet.page * wallet.pageSize)
  const arrow = (target: number, disabled: boolean, label: string, Icon: typeof ChevronLeft) => (
    <Link
      href={hrefForPage(target)}
      aria-label={label}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : undefined}
      className={buttonVariants({ variant: "outline", size: "icon", className: cn("size-10", disabled && "pointer-events-none opacity-40") })}
    >
      <Icon aria-hidden />
    </Link>
  )

  return (
    <div className="flex flex-col gap-3">
      <ul className="-mt-2.5 flex flex-col divide-y">
        {wallet.history.map((h) => (
          <li key={h.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-medium">{pointSourceLabel(h)}</p>
              <p className="truncate text-xs text-muted-foreground">
                {h.workDate ? `Ngày công ${formatYmd(h.workDate)}` : formatDateTime(h.createdAt, timeZone)}
                {h.createdBy ? ` · ${h.createdBy}` : ""}
              </p>
              {h.reason && <p className="line-clamp-2 text-xs text-muted-foreground">{h.reason}</p>}
            </div>
            <span className={cn("shrink-0 font-bold tabular-nums", h.amount > 0 ? "text-reward" : "text-foreground")}>{signedPoints(h.amount)}</span>
          </li>
        ))}
      </ul>

      {wallet.pages > 1 ? (
        <nav aria-label="Trang lịch sử điểm" className="flex flex-col items-center gap-2 border-t pt-3">
          <div className="flex items-center gap-1.5">
            {arrow(wallet.page - 1, wallet.page <= 1, "Trang trước", ChevronLeft)}
            {pageList(wallet.page, wallet.pages).map((p, i) =>
              p === "gap" ? (
                <span key={`gap-${i}`} className="w-6 text-center text-muted-foreground" aria-hidden>
                  …
                </span>
              ) : (
                <Link
                  key={p}
                  href={hrefForPage(p)}
                  aria-current={p === wallet.page ? "page" : undefined}
                  aria-label={`Trang ${p}`}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors",
                    p === wallet.page ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {p}
                </Link>
              ),
            )}
            {arrow(wallet.page + 1, wallet.page >= wallet.pages, "Trang sau", ChevronRight)}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {from}–{to} trong {wallet.total} giao dịch
          </p>
        </nav>
      ) : (
        <p className="text-center text-xs text-muted-foreground tabular-nums">{wallet.total} giao dịch</p>
      )}
    </div>
  )
}
