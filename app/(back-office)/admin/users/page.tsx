import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pagination } from "@/components/pagination"
import { listAccounts, listRoles } from "@/features/identity/accounts"
import { AccountActions, CreateUserButton, UserRolesForm } from "@/features/identity/components/account-forms"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { formatDateTime } from "@/lib/format"
import { findBackOfficeScreen } from "@/lib/navigation"
import { PAGE_SIZE, pageHref, pageParam, paginate } from "@/lib/pagination"
import { can } from "@/lib/permissions"
import { cn } from "@/lib/utils"

const screen = findBackOfficeScreen("/admin/users")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-018 — Người dùng (FR-002, FR-055; PER-014, PER-025, PER-026). Mọi người dùng là Nhân viên; Admin gán thêm vai trò (bảng `roles` —
 * gồm vai trò tự tạo ở SCR-030), tạo tài khoản, khoá / mở, đặt lại mật khẩu. Quản lý trực tiếp không gán ở đây (HR chọn ở phân công).
 * `?role=<mã>&q=`
 */
export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requirePermission("user_roles.manage")
  const sp = await searchParams
  const [users, catalog] = await Promise.all([listAccounts(db), listRoles(db)])
  const options = catalog.roles.filter((r) => !r.implicit)
  const filter = options.find((r) => r.code === sp.role)?.code ?? "all"
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : ""
  const needle = q.toLowerCase()
  const hasRole = (u: (typeof users)[number], code: string) => u.roles.some((x) => x.role.code === code)
  const count = (code: string) => (code === "all" ? users.length : users.filter((u) => hasRole(u, code)).length)
  const filtered = users
    .filter((u) => filter === "all" || hasRole(u, filter))
    .filter((u) => !needle || [u.fullName, u.email, u.employeeCode ?? ""].some((s) => s.toLowerCase().includes(needle)))
  const list = paginate(filtered, pageParam(sp.page), PAGE_SIZE.table)
  const canManage = can(me, "user.manage")
  const now = new Date()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
          <p className="text-muted-foreground">
            Mọi người dùng là Nhân viên. Đánh dấu thêm vai trò — một người nhiều vai trò, nhiều người cùng một vai trò; quyền của từng vai trò
            ở <Link href="/admin/roles" className="font-medium text-primary underline-offset-4 hover:underline">Vai trò & quyền</Link>. Quản lý
            trực tiếp không cần gán: ai được HR chọn làm quản lý ở một phân công thì tự có quyền duyệt đơn.
          </p>
        </div>
        {can(me, "user.create") && <CreateUserButton />}
      </div>

      <Card>
        <CardHeader className="gap-3">
          <nav aria-label="Lọc theo vai trò" className="flex flex-wrap gap-1">
            {[{ code: "all", name: "Tất cả" }, ...options].map((r) => (
              <Link
                key={r.code}
                href={pageHref("/admin/users", { role: r.code === "all" ? undefined : r.code, q: q || undefined }, 1)}
                aria-current={filter === r.code ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted",
                  filter === r.code && "bg-muted text-foreground",
                )}
              >
                {r.name}
                <Badge variant="secondary">{count(r.code)}</Badge>
              </Link>
            ))}
          </nav>
          <form method="get" className="flex gap-2">
            {filter !== "all" && <input type="hidden" name="role" value={filter} />}
            <Label htmlFor="users-q" className="sr-only">Tìm người dùng</Label>
            <Input id="users-q" name="q" defaultValue={q} placeholder="Tìm theo tên, email, mã NV" className="h-9 sm:max-w-xs" />
            <Button type="submit" variant="outline" className="h-9">Lọc</Button>
          </form>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {list.items.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Không có ai khớp bộ lọc.</p>}
          {list.items.map((u) => {
            const isSelf = u.id === me.id
            const locked = !!u.lockedUntil && u.lockedUntil > now
            return (
              <div key={u.id} className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-medium">
                    {u.fullName}
                    {isSelf && <Badge variant="secondary">Bạn</Badge>}
                    {u.disabledAt && <Badge variant="destructive">Đã khoá</Badge>}
                    {locked && <Badge variant="warning">Khoá tạm (sai mật khẩu)</Badge>}
                    {!u.hasPassword && !u.hasSso && <Badge variant="secondary">Chưa có mật khẩu</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {u.email}
                    {u.employeeCode ? ` · ${u.employeeCode}` : ""} · {u.lastLoginAt ? `đăng nhập ${formatDateTime(u.lastLoginAt, env.APP_TIMEZONE)}` : "chưa đăng nhập"}
                  </p>
                </div>
                <div className="flex flex-col gap-2 lg:items-end">
                  <UserRolesForm
                    key={u.roles.map((r) => r.role.id).sort().join()}
                    userId={u.id}
                    initial={u.roles.map((r) => r.role.id)}
                    isSelf={isSelf}
                    options={options}
                  />
                  {canManage && !isSelf && <AccountActions userId={u.id} email={u.email} disabled={!!u.disabledAt} />}
                </div>
              </div>
            )
          })}
          <Pagination
            className="mt-1"
            page={list.page}
            pages={list.pages}
            total={list.total}
            pageSize={list.pageSize}
            href={(p) => pageHref("/admin/users", { role: filter === "all" ? undefined : filter, q: q || undefined }, p)}
            label="Trang người dùng"
            unit="người"
            hideSingle
          />
        </CardContent>
      </Card>
    </div>
  )
}
