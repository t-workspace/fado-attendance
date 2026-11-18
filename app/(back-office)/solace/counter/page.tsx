import type { Metadata } from "next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { listItems } from "@/features/solace/catalog"
import { AvailabilityList } from "@/features/solace/components/availability-list"
import { CounterPanel } from "@/features/solace/components/counter-panel"
import { deliveredToday, deliveredTodayStats, expireStale } from "@/features/solace/redemptions"
import { Pagination } from "@/components/pagination"
import { clampPage, PAGE_SIZE, pageCount, pageHref, pageParam } from "@/lib/pagination"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"
import { localDate, localTime } from "@/lib/time"

const screen = findBackOfficeScreen("/solace/counter")
export const metadata: Metadata = { title: screen.title }

/** SCR-022 — Nhân viên Solace: quét / gõ mã phiếu → Đã giao (FR-040, API-050); Còn / Tạm hết (FR-039, API-048); phiếu đã giao hôm nay. */
export default async function CounterPage({ searchParams }: PageProps<"/solace/counter">) {
  await requirePermission("solace.counter")
  const today = localDate(new Date(), env.APP_TIMEZONE)
  await expireStale(db)
  // Phiếu đã giao hôm nay: 20 phiếu / trang (lib/pagination.ts)
  const stats = await deliveredTodayStats(db, today)
  const page = clampPage(pageParam((await searchParams).page), stats.count, PAGE_SIZE.table)
  const [items, delivered] = await Promise.all([listItems(db, today), deliveredToday(db, today, page)])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">Quét mã QR trên điện thoại nhân viên (hoặc gõ mã 6 số), kiểm tên và món rồi bấm Đã giao — lúc đó mới trừ điểm.</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardContent>
            <CounterPanel />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Đã giao hôm nay ({stats.count})</CardTitle>
              <CardDescription>Tổng {stats.points} điểm</CardDescription>
            </CardHeader>
            <CardContent>
              {delivered.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có phiếu nào.</p>
              ) : (
                <ul className="flex flex-col divide-y text-sm">
                  {delivered.map((d) => (
                    <li key={d.id} className="flex items-center gap-3 py-2">
                      <span className="w-12 font-semibold tabular-nums">{localTime(new Date(d.confirmedAt), env.APP_TIMEZONE)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{d.itemName}</span>
                        <span className="block truncate text-muted-foreground">{d.person}</span>
                      </span>
                      <span className="tabular-nums">{d.points}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Pagination
                className="mt-2"
                page={page}
                pages={pageCount(stats.count, PAGE_SIZE.table)}
                total={stats.count}
                pageSize={PAGE_SIZE.table}
                href={(p) => pageHref("/solace/counter", {}, p)}
                label="Trang phiếu đã giao"
                unit="phiếu"
                hideSingle
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Còn / Tạm hết</CardTitle>
              <CardDescription>Món Tạm hết không có nút đổi trên điện thoại nhân viên.</CardDescription>
            </CardHeader>
            <CardContent>
              <AvailabilityList items={items} large />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
