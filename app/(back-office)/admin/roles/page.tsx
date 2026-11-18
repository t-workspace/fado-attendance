import type { Metadata } from "next"
import { listRoles } from "@/features/identity/accounts"
import { RoleEditor } from "@/features/identity/components/role-editor"
import { requirePermission } from "@/lib/auth"
import { db } from "@/lib/db"
import { findBackOfficeScreen } from "@/lib/navigation"

const screen = findBackOfficeScreen("/admin/roles")
export const metadata: Metadata = { title: screen.title }

/**
 * SCR-030 — Vai trò & quyền (FR-056, PER-027 `roles.manage`; ADR-019). RBAC user → role → permission: vai trò là nhóm quyền, người dùng
 * nhận quyền cộng dồn từ mọi vai trò. "Nhân viên" và "Quản lý trực tiếp" tự động (không gán tay). Đổi quyền có hiệu lực ở request kế tiếp.
 */
export default async function RolesPage() {
  await requirePermission("roles.manage")
  const catalog = await listRoles(db)
  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight">{screen.title}</h1>
        <p className="text-muted-foreground">
          Mỗi vai trò là một nhóm quyền. Một người có nhiều vai trò thì có tất cả quyền của các vai trò đó. &ldquo;Nhân viên&rdquo; (mọi người) và
          &ldquo;Quản lý trực tiếp&rdquo; (người được HR chọn làm quản lý ở một phân công) được cấp tự động. Mọi thay đổi ghi vào nhật ký.
        </p>
      </div>
      <RoleEditor catalog={catalog} />
    </div>
  )
}
