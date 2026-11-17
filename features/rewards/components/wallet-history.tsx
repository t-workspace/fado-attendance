import { Pagination } from "@/components/pagination"
import { formatYmd } from "@/features/attendance/engine/workday"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { pointSourceLabel, signedPoints } from "../labels"
import type { Wallet } from "../wallet"

/** FR-019 — lịch sử ví: nguồn, ngày công, lý do (nếu có), số điểm ± (AC-067). Phân trang 10 dòng, số trang rút gọn. */
export function WalletHistory({ wallet, hrefForPage, timeZone }: { wallet: Wallet; hrefForPage: (page: number) => string; timeZone: string }) {
  if (wallet.total === 0) {
    return <p className="text-sm text-muted-foreground">Chưa có điểm nào. Chấm vào đúng giờ để mở hộp điểm đầu tiên nhé!</p>
  }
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

      <Pagination
        page={wallet.page}
        pages={wallet.pages}
        total={wallet.total}
        pageSize={wallet.pageSize}
        href={hrefForPage}
        label="Trang lịch sử điểm"
        unit="giao dịch"
      />
    </div>
  )
}
