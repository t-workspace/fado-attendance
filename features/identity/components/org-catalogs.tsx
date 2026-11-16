"use client"

import { useState, useTransition } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ActionResult } from "@/lib/errors"
import {
  deleteCompany,
  deleteDepartment,
  deletePosition,
  upsertCompany,
  upsertDepartment,
  upsertPosition,
} from "../employee-actions"
import type { Organization } from "../employees"

const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

type Saved = ActionResult<{ id: string }> & { field?: string }

/** Nút xoá + hộp xác nhận (STYLE_DESIGN §6). Còn người dùng → khoá nút, nói lý do. */
function DeleteButton({ label, blockedBy, onDelete }: { label: string; blockedBy: string | null; onDelete: () => Promise<ActionResult<unknown>> }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={blockedBy ? `Không xoá được ${label}: ${blockedBy}` : `Xoá ${label}`}
        title={blockedBy ?? undefined}
        onClick={() => setOpen(true)}
        disabled={pending || !!blockedBy}
      >
        <Trash2 aria-hidden />
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá “{label}”?</AlertDialogTitle>
          <AlertDialogDescription>Mục này không còn trong danh sách chọn khi onboarding. Không ảnh hưởng quyền hay đơn của ai.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Hủy</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onDelete()
                if (r.ok) {
                  toast.success("Đã xoá")
                  setOpen(false)
                } else toast.error(r.error.message)
              })
            }
          >
            Xoá
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Form một ô tên (công ty, vị trí). */
function NameForm({ idPrefix, what, initial, onSave, onDone }: { idPrefix: string; what: string; initial?: string; onSave: (name: string) => Promise<Saved>; onDone?: () => void }) {
  const [name, setName] = useState(initial ?? "")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await onSave(name)
          if (!r.ok) return setError(r.error.message)
          toast.success(initial ? `Đã đổi tên ${what}` : `Đã thêm ${what}`)
          if (!initial) setName("")
          onDone?.()
        })
      }}
    >
      <Label htmlFor={idPrefix} className={initial ? "sr-only" : undefined}>{initial ? `Tên ${what}` : `Thêm ${what}`}</Label>
      <div className="flex gap-2">
        <Input id={idPrefix} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-invalid={!!error || undefined} className="h-9" required />
        <Button type="submit" variant="outline" className="h-9" disabled={pending}>{initial ? "Lưu" : "Thêm"}</Button>
        {onDone && <Button type="button" variant="ghost" className="h-9" onClick={onDone} disabled={pending}>Hủy</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  )
}

type NameRow = { id: string; name: string; userCount: number; departmentCount?: number }

/** Danh mục chỉ có tên: công ty (API-061, API-062), vị trí (API-059, API-060). */
export function NameCatalog({ kind, rows }: { kind: "company" | "position"; rows: NameRow[] }) {
  const what = kind === "company" ? "công ty" : "vị trí"
  const save = kind === "company" ? upsertCompany : upsertPosition
  const remove = kind === "company" ? deleteCompany : deletePosition
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y">
        {rows.length === 0 && <li className="py-3 text-sm text-muted-foreground">Chưa có {what} nào.</li>}
        {rows.map((r) =>
          editing === r.id ? (
            <li key={r.id} className="py-2">
              <NameForm idPrefix={`${kind}-${r.id}`} what={what} initial={r.name} onSave={(name) => save({ id: r.id, name })} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm">{r.name}</span>
                <Badge variant="secondary">{r.userCount} người</Badge>
                {r.departmentCount !== undefined && <Badge variant="secondary">{r.departmentCount} phòng ban</Badge>}
              </span>
              <span className="flex shrink-0">
                <Button variant="ghost" size="icon" aria-label={`Đổi tên ${r.name}`} onClick={() => setEditing(r.id)}><Pencil aria-hidden /></Button>
                <DeleteButton
                  label={r.name}
                  blockedBy={r.userCount || r.departmentCount ? `còn ${r.userCount} người${r.departmentCount ? `, ${r.departmentCount} phòng ban` : ""}` : null}
                  onDelete={() => remove({ id: r.id })}
                />
              </span>
            </li>
          ),
        )}
      </ul>
      <NameForm idPrefix={`${kind}-new`} what={what} onSave={(name) => save({ name })} />
    </div>
  )
}

type DeptRow = Organization["departments"][number]

function DepartmentForm({ org, people, row, onDone }: { org: Organization; people: { id: string; name: string }[]; row?: DeptRow; onDone?: () => void }) {
  const [companyId, setCompanyId] = useState(row?.companyId ?? org.companies[0]?.id ?? "")
  const [name, setName] = useState(row?.name ?? "")
  const [headId, setHeadId] = useState(row?.headId ?? "")
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  const [pending, start] = useTransition()
  const id = row?.id ?? "new"
  return (
    <form
      className="grid gap-3 md:grid-cols-[1fr_1.2fr_1.2fr_auto] md:items-end"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await upsertDepartment({ id: row?.id, companyId, name, headId: headId || null })
          if (!r.ok) return setError({ field: r.field, message: r.error.message })
          toast.success(row ? "Đã lưu phòng ban" : "Đã thêm phòng ban")
          if (!row) {
            setName("")
            setHeadId("")
          }
          onDone?.()
        })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`dept-company-${id}`}>Công ty</Label>
        <select id={`dept-company-${id}`} value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={selectClass} required>
          {org.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`dept-name-${id}`}>Tên phòng ban</Label>
        <Input id={`dept-name-${id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="VD: Kinh doanh" className="h-9" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`dept-head-${id}`}>Trưởng phòng (gợi ý làm manager)</Label>
        <select id={`dept-head-${id}`} value={headId} onChange={(e) => setHeadId(e.target.value)} className={selectClass}>
          <option value="">— Không có —</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="outline" className="h-9" disabled={pending || !org.companies.length}>{row ? "Lưu" : "Thêm"}</Button>
        {onDone && <Button type="button" variant="ghost" className="h-9" onClick={onDone} disabled={pending}>Hủy</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive md:col-span-4">{error.message}</p>}
    </form>
  )
}

/** Danh mục phòng ban (API-063, API-064): theo công ty, có trưởng phòng. */
export function DepartmentCatalog({ org, people }: { org: Organization; people: { id: string; name: string }[] }) {
  const [editing, setEditing] = useState<string | null>(null)
  const companyName = (id: string) => org.companies.find((c) => c.id === id)?.name ?? ""
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y">
        {org.departments.length === 0 && <li className="py-3 text-sm text-muted-foreground">Chưa có phòng ban nào.</li>}
        {org.departments.map((d) =>
          editing === d.id ? (
            <li key={d.id} className="py-3"><DepartmentForm org={org} people={people} row={d} onDone={() => setEditing(null)} /></li>
          ) : (
            <li key={d.id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{d.name}</span>
                  <span className="text-muted-foreground">{companyName(d.companyId)}</span>
                  <Badge variant="secondary">{d.userCount} người</Badge>
                </span>
                <span className="block text-sm text-muted-foreground">Trưởng phòng: {d.headName ?? "chưa có"}</span>
              </span>
              <span className="flex shrink-0">
                <Button variant="ghost" size="icon" aria-label={`Sửa phòng ban ${d.name}`} onClick={() => setEditing(d.id)}><Pencil aria-hidden /></Button>
                <DeleteButton label={d.name} blockedBy={d.userCount ? `còn ${d.userCount} người` : null} onDelete={() => deleteDepartment({ id: d.id })} />
              </span>
            </li>
          ),
        )}
      </ul>
      {org.companies.length ? <DepartmentForm org={org} people={people} /> : <p className="text-sm text-muted-foreground">Thêm công ty trước.</p>}
    </div>
  )
}
