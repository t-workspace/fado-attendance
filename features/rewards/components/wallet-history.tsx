import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { formatYmd } from "@/features/attendance/engine/workday"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { pointSourceLabel, signedPoints } from "../labels"
import type { Wallet } from "../wallet"

/** FR-019 — lịch sử ví: nguồn, ngày công, lý do (nếu có), số điểm ± (AC-067). Phân trang. */
export function WalletHistory({ wallet, hrefForPage, timeZone }: { wallet: Wallet; hrefForPage: (page: number) => string; timeZone: string }) {
  if (wallet.total === 0) {
    return <p className="text-sm text-muted-foreground">Chưa có điểm nào. Chấm vào đúng giờ để mở hộp điểm đầu tiên nhé!</p>
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y">
        {wallet.history.map((h) => (
          <li key={h.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-medium">{pointSourceLabel(h)}</p>
              <p className="text-xs text-muted-foreground">
                {h.workDate ? `Ngày công ${formatYmd(h.workDate)}` : formatDateTime(h.createdAt, timeZone)}
                {h.createdBy ? ` · ${h.createdBy}` : ""}
              </p>
              {h.reason && <p className="text-xs text-muted-foreground">{h.reason}</p>}
            </div>
            <span className={cn("shrink-0 font-bold tabular-nums", h.amount > 0 ? "text-reward" : "text-foreground")}>{signedPoints(h.amount)}</span>
          </li>
        ))}
      </ul>
      {wallet.pages > 1 && (
        <nav aria-label="Trang lịch sử" className="flex items-center justify-between text-sm">
          <Link
            href={hrefForPage(wallet.page - 1)}
            aria-disabled={wallet.page <= 1}
            className={buttonVariants({ variant: "outline", size: "sm", className: wallet.page <= 1 ? "pointer-events-none opacity-50" : "" })}
          >
            Trước
          </Link>
          <span className="text-muted-foreground">
            Trang {wallet.page}/{wallet.pages}
          </span>
          <Link
            href={hrefForPage(wallet.page + 1)}
            aria-disabled={wallet.page >= wallet.pages}
            className={buttonVariants({ variant: "outline", size: "sm", className: wallet.page >= wallet.pages ? "pointer-events-none opacity-50" : "" })}
          >
            Sau
          </Link>
        </nav>
      )}
    </div>
  )
}
