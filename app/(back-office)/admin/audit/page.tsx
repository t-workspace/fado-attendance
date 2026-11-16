import type { Metadata } from "next"
import Link from "next/link"
import { ScrollText } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AUDIT_GROUPS, AUDIT_PAGE_SIZE, listAuditLogs, type AuditGroup } from "@/features/identity/audit"
import { auditActionLabel, auditChange } from "@/features/identity/audit-labels"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Nhật ký thao tác" }

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined
const isUuid = (v?: string) => !!v && /^[0-9a-f-]{36}$/i.test(v)
const isYmd = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** SCR-020 — Nhật ký thao tác (UC-009 · FR-004). Chỉ xem: không có nút sửa / xoá (AC-008). */
export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requirePermission("audit.view")
  const sp = await searchParams
  const personId = isUuid(one(sp.person)) ? one(sp.person) : undefined
  const group = one(sp.group) && one(sp.group)! in AUDIT_GROUPS ? (one(sp.group) as AuditGroup) : undefined
  const from = isYmd(one(sp.from)) ? one(sp.from) : undefined
  const to = isYmd(one(sp.to)) ? one(sp.to) : undefined
  const page = Math.max(1, Number(one(sp.page)) || 1)

  const [{ items, total }, people] = await Promise.all([
    listAuditLogs({ personId, group, from, to, page }, env.APP_TIMEZONE),
    db.user.findMany({ select: { id: true, fullName: true, email: true }, orderBy: { fullName: "asc" }, take: 500 }),
  ])
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE))
  const fmt = (d: Date) => formatDateTime(d, env.APP_TIMEZONE)
  const qs = (p: number) =>
    "?" + new URLSearchParams(Object.entries({ person: personId, group, from, to, page: String(p) }).filter(([, v]) => v) as [string, string][]).toString()

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Nhật ký thao tác</h1>
        <p className="text-muted-foreground">Ai làm gì, lúc nào, cũ → mới. Nhật ký chỉ xem, không sửa hay xoá được.</p>
      </div>

      <Card>
        <CardContent>
          <form method="get" className="grid items-end gap-3 md:grid-cols-[2fr_1.5fr_1fr_1fr_auto]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-person">Người (làm hoặc bị tác động)</Label>
              <select id="f-person" name="person" defaultValue={personId ?? ""} className={selectClass}>
                <option value="">Tất cả</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-group">Loại</Label>
              <select id="f-group" name="group" defaultValue={group ?? ""} className={selectClass}>
                <option value="">Tất cả</option>
                {Object.entries(AUDIT_GROUPS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-from">Từ ngày</Label>
              <Input id="f-from" name="from" type="date" defaultValue={from} className="h-9" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="f-to">Đến ngày</Label>
              <Input id="f-to" name="to" type="date" defaultValue={to} className="h-9" />
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="h-9">
                Lọc
              </Button>
              <Link href="/admin/audit" className={buttonVariants({ variant: "ghost", className: "h-9" })}>
                Bỏ lọc
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <ScrollText className="size-8 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">Không có dòng nhật ký nào khớp bộ lọc.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/50 text-left text-muted-foreground">
                <tr className="h-10 [&>th]:px-3 [&>th]:font-medium">
                  <th className="whitespace-nowrap">Thời điểm</th>
                  <th>Người làm</th>
                  <th>Thao tác</th>
                  <th>Đối tượng</th>
                  <th>Thay đổi</th>
                  <th>Lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((r) => {
                  const a = auditActionLabel(r.action)
                  return (
                    <tr key={r.id} className="h-10 align-top [&>td]:px-3 [&>td]:py-2">
                      <td className="whitespace-nowrap tabular-nums">{fmt(r.createdAt)}</td>
                      <td>{r.actor?.fullName ?? "Hệ thống"}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {a.label}
                          {a.denied && <Badge variant="destructive">Bị chặn — tự thao tác</Badge>}
                        </div>
                      </td>
                      <td>{r.subject ?? "—"}</td>
                      <td>{auditChange(r.before, r.after, fmt) ?? "—"}</td>
                      <td className="text-muted-foreground">{r.reason ?? "—"}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {pages > 1 && (
        <div className="flex items-center gap-2 text-sm">
          {page > 1 && (
            <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={qs(page - 1)}>
              Trang trước
            </Link>
          )}
          <span className="text-muted-foreground tabular-nums">
            Trang {page}/{pages} · {total} dòng
          </span>
          {page < pages && (
            <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={qs(page + 1)}>
              Trang sau
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
