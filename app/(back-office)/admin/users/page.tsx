import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { listUsers } from "@/features/identity/actions"
import { UserRolesForm } from "@/features/identity/components/user-roles-form"
import { requirePermission } from "@/lib/auth"
import { ASSIGNABLE_ROLES, ROLE_HINTS, ROLE_LABELS } from "@/lib/rbac"
import { cn } from "@/lib/utils"
import { Pagination } from "@/components/pagination"
import { PAGE_SIZE, pageHref, pageParam, paginate } from "@/lib/pagination"

export const metadata: Metadata = { title: "Người dùng & vai trò" }

type Filter = "all" | (typeof ASSIGNABLE_ROLES)[number]

/**
 * SCR-018 — Người dùng & vai trò (FR-002, PER-014). Mọi người dùng là Nhân viên (User); Admin gán thêm HR, BOD, Admin,
 * Quản lý Solace — cộng dồn, nhiều người cùng một vai trò. Manager không gán ở đây (HR chọn manager khi onboarding). `?role=`
 */
export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requirePermission("user_roles.manage")
  const sp = await searchParams
  const filter: Filter = ASSIGNABLE_ROLES.find((r) => r === sp.role) ?? "all"
  const users = await listUsers()
  const count = (r: Filter) => (r === "all" ? users.length : users.filter((u) => u.roles.some((x) => x.role === r)).length)
  const filtered = filter === "all" ? users : users.filter((u) => u.roles.some((x) => x.role === filter))
  // 20 người / trang (quy ước lib/pagination.ts); đổi vai trò lọc → về trang 1
  const list = paginate(filtered, pageParam(sp.page), PAGE_SIZE.table)
  const rows = list.items

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Người dùng & vai trò</h1>
        <p className="text-muted-foreground">
          Mọi người dùng là Nhân viên. Đánh dấu thêm vai trò — một người có thể nhiều vai trò, nhiều người cùng một vai trò. Manager không cần gán:
          ai được HR chọn làm manager của nhân viên khác thì tự có quyền duyệt đơn.
        </p>
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {ASSIGNABLE_ROLES.map((r) => (
          <div key={r} className="rounded-lg border p-3">
            <dt className="font-medium">{ROLE_LABELS[r]}</dt>
            <dd className="text-muted-foreground">{ROLE_HINTS[r]}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Lọc theo vai trò" className="flex flex-wrap gap-1">
        {(["all", ...ASSIGNABLE_ROLES] as Filter[]).map((r) => (
          <Link
            key={r}
            href={r === "all" ? "/admin/users" : `/admin/users?role=${r}`}
            aria-current={filter === r ? "page" : undefined}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted",
              filter === r && "bg-muted text-foreground",
            )}
          >
            {r === "all" ? "Tất cả" : ROLE_LABELS[r]}
            <Badge variant="secondary">{count(r)}</Badge>
          </Link>
        ))}
      </nav>

      <Card>
        <CardContent className="flex flex-col divide-y">
          {rows.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Chưa có ai giữ vai trò này.</p>}
          {rows.map((u) => (
            <div key={u.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="font-medium">
                  {u.fullName} {u.id === me.id && <Badge variant="secondary">Bạn</Badge>}
                </p>
                <p className="truncate text-sm text-muted-foreground">{u.email}</p>
              </div>
              <UserRolesForm key={u.roles.map((r) => r.role).sort().join()} userId={u.id} initial={u.roles.map((r) => r.role)} isSelf={u.id === me.id} />
            </div>
          ))}
          <Pagination
            className="mt-1"
            page={list.page}
            pages={list.pages}
            total={list.total}
            pageSize={list.pageSize}
            href={(p) => pageHref("/admin/users", { role: filter === "all" ? undefined : filter }, p)}
            label="Trang người dùng"
            unit="người"
            hideSingle
          />
        </CardContent>
      </Card>
    </div>
  )
}
