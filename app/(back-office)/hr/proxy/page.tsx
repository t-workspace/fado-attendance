import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { NoDeviceToggle, ProxyCheckForm } from "@/features/attendance/components/proxy-check-form"
import { PROXY_REASONS, proxyPeople, todayProxyEvents } from "@/features/attendance/proxy"
import { requireRole } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { findBackOfficeScreen } from "@/lib/navigation"

const screen = findBackOfficeScreen("/hr/proxy")
export const metadata: Metadata = { title: screen.title }

/** SCR-013 — HR chấm hộ (UC-011 · FR-027; BR-001, BR-023; API-025) + cờ "Không có máy phù hợp". */
export default async function ProxyPage() {
  const me = await requireRole("HR")
  const [people, events] = await Promise.all([proxyPeople(db, env.APP_TIMEZONE), todayProxyEvents(db, env.APP_TIMEZONE)])
  const flagged = people.filter((p) => p.noSuitableDevice)

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Chấm hộ</h1>
        <p className="text-muted-foreground">Chỉ chấm hộ khi người đó đang có mặt trước bạn. Giờ ghi nhận là lúc bạn bấm; mọi lần chấm hộ ghi vào nhật ký.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Chấm hộ</CardTitle>
            <CardDescription>Chưa chấm vào → chấm vào; đã vào → chấm ra.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProxyCheckForm people={people} meId={me.id} reasons={PROXY_REASONS} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Chấm hộ hôm nay</CardTitle>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có lần chấm hộ nào hôm nay.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {events.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-2 py-2 text-sm first:pt-0 last:pb-0">
                    <span className="w-12 font-semibold tabular-nums">{e.time}</span>
                    <span className="font-medium">{e.user.fullName}</span>
                    <Badge variant="outline">{e.kind === "IN" ? "Vào" : "Ra"}</Badge>
                    {e.voidedAt && <Badge variant="secondary">Đã thay thế</Badge>}
                    <span className="basis-full text-[13px] text-muted-foreground">
                      {e.reason} · bởi {e.createdBy.fullName}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cờ &quot;Không có máy phù hợp&quot;</CardTitle>
          <CardDescription>
            Người có cờ chấm qua HR như tự chấm (có hộp quà, dư công, chuỗi). Đang bật: {flagged.length} người.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                </div>
                <NoDeviceToggle userId={p.id} value={p.noSuitableDevice} disabled={p.id === me.id} name={p.fullName} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
