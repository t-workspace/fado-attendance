"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { setUserRoles } from "@/features/identity/actions"
import { ROLE_LABELS } from "@/lib/rbac"

const OPTIONS = ["HR", "ADMIN", "SOLACE_STAFF"] as const

export function UserRolesForm({ userId, initial, isSelf }: { userId: string; initial: string[]; isSelf: boolean }) {
  const [roles, setRoles] = useState<string[]>(initial)
  const [pending, start] = useTransition()
  const dirty = roles.slice().sort().join() !== initial.slice().sort().join()

  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await setUserRoles({ userId, roles })
          if (res.ok) toast.success("Đã lưu vai trò")
          else toast.error(res.error.message)
        })
      }}
    >
      {OPTIONS.map((r) => (
        <label key={r} className="flex items-center gap-1.5 text-sm">
          <input
            id={`role-${userId}-${r}`}
            type="checkbox"
            className="size-4 accent-primary"
            checked={roles.includes(r)}
            disabled={isSelf || pending}
            onChange={(e) => setRoles((cur) => (e.target.checked ? [...cur, r] : cur.filter((x) => x !== r)))}
          />
          {ROLE_LABELS[r]}
        </label>
      ))}
      {isSelf ? (
        <span className="text-xs text-muted-foreground">Của bạn — cần Admin khác thay đổi</span>
      ) : (
        <Button type="submit" size="sm" variant="outline" disabled={!dirty || pending}>
          Lưu
        </Button>
      )}
    </form>
  )
}
