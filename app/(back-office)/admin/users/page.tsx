import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { listUsers } from "@/features/identity/actions"
import { UserRolesForm } from "@/features/identity/components/user-roles-form"
import { requireRole } from "@/lib/auth"

export const metadata: Metadata = { title: "Người dùng & vai trò" }

/** SCR-018 — Người dùng & vai trò (FR-002). Mọi người dùng đều là Nhân viên; vai trò thêm cộng dồn. */
export default async function UsersPage() {
  const me = await requireRole("ADMIN")
  const users = await listUsers()
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Người dùng & vai trò</h1>
        <p className="text-muted-foreground">Mọi người dùng là Nhân viên. Đánh dấu thêm vai trò HR, Admin hệ thống, Nhân viên quầy Solace.</p>
      </div>
      <Card>
        <CardContent className="flex flex-col divide-y">
          {users.map((u) => (
            <div key={u.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="font-medium">
                  {u.fullName} {u.id === me.id && <Badge variant="secondary">Bạn</Badge>}
                </p>
                <p className="truncate text-sm text-muted-foreground">{u.email}</p>
              </div>
              <UserRolesForm userId={u.id} initial={u.roles.map((r) => r.role)} isSelf={u.id === me.id} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
