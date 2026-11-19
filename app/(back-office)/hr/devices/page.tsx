import type { Metadata } from "next"
import Link from "next/link"
import { ShieldCheck, Smartphone } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DeviceExceptionForm, RevokeExceptionButton } from "@/features/devices/components/device-exception-form"
import { DeviceReviewActions } from "@/features/devices/components/device-review-actions"
import { DEVICE_STATUS } from "@/features/devices/labels"
import {
  countPendingDevices,
  listActiveDeviceExceptions,
  listAttendanceUsers,
  listDevicesForReview,
  REVIEW_PAGE_SIZE,
  type ReviewDevice,
} from "@/features/devices/queries"
import { requirePermission } from "@/lib/auth"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { Pagination } from "@/components/pagination"
import { PAGE_SIZE, pageHref, pageParam, paginate } from "@/lib/pagination"

export const metadata: Metadata = { title: "Thiết bị & ngoại lệ" }

const TABS = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "active", label: "Đang dùng" },
  { key: "exceptions", label: "Ngoại lệ" },
] as const
type TabKey = (typeof TABS)[number]["key"]

const fmt = (d: Date) => formatDateTime(d, env.APP_TIMEZONE)

function DeviceItem({ d, meId }: { d: ReviewDevice; meId: string }) {
  const s = DEVICE_STATUS[d.status]
  const isMine = d.user.id === meId
  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{d.user.fullName}</span>
            {isMine && <Badge variant="secondary">Bạn</Badge>}
            <Badge variant={s.variant}>{s.label}</Badge>
          </div>
          <span className="truncate text-sm text-muted-foreground">{d.user.email}</span>
          <span className="text-[13px] text-muted-foreground">
            {d.label} · đăng ký {fmt(d.createdAt)}
            {d.status === "ACTIVE" && d.reviewedAt && <> · duyệt {fmt(d.reviewedAt)}{d.reviewedBy ? ` bởi ${d.reviewedBy.fullName}` : ""}</>}
            {d.backupEligible && " · Passkey đồng bộ"}
          </span>
          {d.sharedWith.length > 0 && (
            <span className="text-sm font-medium text-warning">
              ⚠ Máy này từng đăng ký cho {d.sharedWith.join(", ")} — hỏi rõ trước khi duyệt
            </span>
          )}
          {d.userAgent && <span className="truncate text-xs text-muted-foreground" title={d.userAgent}>{d.userAgent}</span>}
        </div>
      </div>
      <DeviceReviewActions deviceId={d.id} status={d.status as "PENDING" | "ACTIVE"} owner={d.user.fullName} />
    </div>
  )
}

/** SCR-011 — HR: Thiết bị & ngoại lệ (UC-002 · FR-006, FR-007). */
export default async function HrDevicesPage({ searchParams }: PageProps<"/hr/devices">) {
  const me = await requirePermission("device.review")
  const sp = await searchParams
  const tab: TabKey = TABS.some((t) => t.key === sp.tab) ? (sp.tab as TabKey) : "pending"
  const page = pageParam(sp.page)
  const pendingCount = await countPendingDevices()

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Thiết bị & ngoại lệ</h1>
        <p className="text-muted-foreground">
          Đối chiếu trực tiếp với nhân viên trước khi duyệt. Duyệt máy mới thì máy đang dùng của người đó tự thu hồi.
        </p>
      </div>

      <nav aria-label="Lọc" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/hr/devices?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors",
              tab === t.key && "bg-background text-foreground shadow-sm",
            )}
          >
            {t.label}
            {t.key === "pending" && pendingCount > 0 && <Badge variant="warning">{pendingCount}</Badge>}
          </Link>
        ))}
      </nav>

      {tab === "exceptions" ? <ExceptionsTab page={page} /> : <DevicesTab status={tab === "pending" ? "PENDING" : "ACTIVE"} page={page} meId={me.id} tab={tab} />}
    </div>
  )
}

async function DevicesTab({ status, page, meId, tab }: { status: "PENDING" | "ACTIVE"; page: number; meId: string; tab: TabKey }) {
  const { items, total } = await listDevicesForReview(status, page)
  const pages = Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE))
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
          <ShieldCheck className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground">{status === "PENDING" ? "Không có thiết bị nào chờ duyệt." : "Chưa có thiết bị nào đang dùng."}</p>
        </CardContent>
      </Card>
    )
  }
  return (
    <>
      <Card>
        <CardContent className="flex flex-col divide-y">
          {items.map((d) => (
            <DeviceItem key={d.id} d={d} meId={meId} />
          ))}
        </CardContent>
      </Card>
      <Pagination
        page={Math.min(page, pages)}
        pages={pages}
        total={total}
        pageSize={REVIEW_PAGE_SIZE}
        href={(p) => pageHref("/hr/devices", { tab }, p)}
        label="Trang thiết bị"
        unit="thiết bị"
      />
    </>
  )
}

async function ExceptionsTab({ page }: { page: number }) {
  const [all, users] = await Promise.all([listActiveDeviceExceptions(), listAttendanceUsers()])
  // Ngoại lệ đang hiệu lực: 20 dòng / trang (lib/pagination.ts)
  const list = paginate(all, page, PAGE_SIZE.table)
  const exceptions = list.items
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Bật ngoại lệ thiết bị</CardTitle>
          <CardDescription>
            Cho người có máy không chạy được Passkey chấm bằng tài khoản Fado + Wi-Fi văn phòng, tối đa 14 ngày. Lần chấm được gắn nhãn
            &quot;Ngoại lệ thiết bị&quot;. Bật lại cho người đang có ngoại lệ = gia hạn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DeviceExceptionForm users={users} />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Đang hiệu lực</h2>
        {exceptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có ngoại lệ nào đang hiệu lực.</p>
        ) : (
          <Card>
            <CardContent className="flex flex-col divide-y">
              {exceptions.map((e) => (
                <div key={e.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{e.user.fullName}</span>
                      <Badge variant="secondary">Ngoại lệ thiết bị</Badge>
                    </div>
                    <span className="text-[13px] text-muted-foreground">
                      Từ {fmt(e.validFrom)} đến {fmt(e.validTo)} · bật bởi {e.grantedBy.fullName}
                    </span>
                    <span className="text-sm">Lý do: {e.reason}</span>
                  </div>
                  <RevokeExceptionButton exceptionId={e.id} owner={e.user.fullName} />
                </div>
              ))}
              <Pagination
                className="mt-1"
                page={list.page}
                pages={list.pages}
                total={list.total}
                pageSize={list.pageSize}
                href={(p) => pageHref("/hr/devices", { tab: "exceptions" }, p)}
                label="Trang ngoại lệ thiết bị"
                unit="ngoại lệ"
                hideSingle
              />
            </CardContent>
          </Card>
        )}
      </section>
    </>
  )
}
