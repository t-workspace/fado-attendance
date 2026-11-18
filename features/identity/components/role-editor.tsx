"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteRole, saveRole } from "../actions"
import type { RoleCatalog } from "../accounts"

type Role = RoleCatalog["roles"][number]
type Perm = RoleCatalog["permissions"][number]

function groups(perms: Perm[]) {
  const map = new Map<string, Perm[]>()
  for (const p of perms) map.set(p.groupName, [...(map.get(p.groupName) ?? []), p])
  return [...map.entries()]
}

/** SCR-030 — một vai trò: tên, mô tả, quyền theo nhóm (API-076, API-077). Vai trò hệ thống không đổi mã, không xoá. */
function RoleCard({ role, permissions, isNew, onDone }: { role: Role | null; permissions: Perm[]; isNew?: boolean; onDone?: () => void }) {
  const [code, setCode] = useState("")
  const [name, setName] = useState(role?.name ?? "")
  const [description, setDescription] = useState(role?.description ?? "")
  const [checked, setChecked] = useState<string[]>(role?.permissions ?? [])
  const [pending, start] = useTransition()
  const router = useRouter()
  const dirty = isNew || name !== role?.name || (description || "") !== (role?.description || "") || checked.slice().sort().join() !== (role?.permissions ?? []).slice().sort().join()

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border p-4"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveRole({ id: role?.id, code: isNew ? code : undefined, name, description: description || null, permissions: checked })
          if (!r.ok) return void toast.error(r.error.message)
          toast.success(isNew ? `Đã tạo vai trò ${name}` : `Đã lưu vai trò ${name}`)
          onDone?.()
          router.refresh()
        })
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          {isNew ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="role-new-code">Mã vai trò</Label>
                <Input id="role-new-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="VD: KE_TOAN" className="h-9 font-mono" />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="role-new-name">Tên hiển thị</Label>
                <Input id="role-new-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Kế toán" className="h-9" />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label={`Tên vai trò ${role!.code}`} value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-56 font-medium" />
              <Badge variant="secondary" className="font-mono">{role!.code}</Badge>
              {role!.implicit && <Badge variant="info">Tự động</Badge>}
              {!role!.implicit && <Badge variant="secondary">{role!.userCount} người</Badge>}
            </div>
          )}
          <Input
            aria-label="Mô tả" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả ngắn"
            className="h-8 text-sm text-muted-foreground"
          />
        </div>
        <div className="flex gap-2">
          {role && !role.isSystem && (
            <Button
              type="button" size="sm" variant="ghost" disabled={pending} aria-label={`Xoá vai trò ${role.name}`}
              onClick={() =>
                start(async () => {
                  const r = await deleteRole({ id: role.id })
                  if (!r.ok) return void toast.error(r.error.message)
                  toast.success(`Đã xoá vai trò ${role.name}`)
                  router.refresh()
                })
              }
            >
              <Trash2 aria-hidden />
            </Button>
          )}
          <Button type="submit" size="sm" disabled={!dirty || pending}>{isNew ? "Tạo vai trò" : "Lưu"}</Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {groups(permissions).map(([group, list]) => (
          <fieldset key={group} className="flex flex-col gap-1.5">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</legend>
            {list.map((p) => (
              <label key={p.code} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox" className="mt-0.5 size-4 accent-primary" checked={checked.includes(p.code)} disabled={pending}
                  onChange={(e) => setChecked((cur) => (e.target.checked ? [...cur, p.code] : cur.filter((x) => x !== p.code)))}
                />
                <span>{p.name}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </form>
  )
}

export function RoleEditor({ catalog }: { catalog: RoleCatalog }) {
  const [adding, setAdding] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      {catalog.roles.map((r) => (
        <RoleCard key={`${r.id}:${r.permissions.slice().sort().join()}:${r.name}`} role={r} permissions={catalog.permissions} />
      ))}
      {adding ? (
        <RoleCard role={null} permissions={catalog.permissions} isNew onDone={() => setAdding(false)} />
      ) : (
        <div>
          <Button type="button" variant="outline" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> Thêm vai trò
          </Button>
        </div>
      )}
    </div>
  )
}
