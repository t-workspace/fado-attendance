"use client"

import { useState, useTransition } from "react"
import { ChevronRight, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { EmploymentType } from "@/lib/generated/prisma/enums"
import { deleteAssignment, saveAssignment, updateEmployee } from "../employee-actions"
import type { AssignmentRow, EmployeeRow, Organization } from "../employees"

const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30"

type Person = { id: string; name: string }
const EMPLOYMENT: Record<EmploymentType, string> = {
  FULL_TIME: "Toàn thời gian", PART_TIME: "Bán thời gian", PROBATION: "Thử việc", INTERN: "Thực tập", CONTRACTOR: "Cộng tác viên",
}
type FormError = { field?: string; message: string } | null

/** Tên phòng ban kèm phòng ban cha ("Phòng Công nghệ › AI Automation") */
function deptLabel(org: Organization, id: string | null) {
  const d = org.departments.find((x) => x.id === id)
  if (!d) return null
  const parent = d.parentId ? org.departments.find((x) => x.id === d.parentId) : null
  return parent ? `${parent.name} › ${d.name}` : d.name
}

/**
 * Một phân công (API-069, ADR-020): công ty → phòng ban / bộ phận (gợi ý trưởng phòng làm quản lý) → vị trí → quản lý trực tiếp →
 * nơi làm việc, loại hình, ngày vào làm; "Phân công chính" dùng cho hiển thị / bảng công.
 */
function AssignmentForm({
  userId, row, org, people, onDone, onCancel, only,
}: { userId: string; row: AssignmentRow | null; org: Organization; people: Person[]; onDone: () => void; onCancel: () => void; only: boolean }) {
  const [v, setV] = useState<Omit<AssignmentRow, "id">>(
    row ?? {
      companyId: org.companies[0]?.id ?? "", departmentId: null, positionId: null, managerId: null, workLocationId: org.workLocations[0]?.id ?? null,
      employmentType: "FULL_TIME", startDate: null, isPrimary: only,
    },
  )
  const [error, setError] = useState<FormError>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const err = (f: string) => (error?.field === f ? error.message : null)
  const departments = org.departments
    .filter((d) => d.companyId === v.companyId)
    .map((d) => ({ ...d, label: deptLabel(org, d.id)! }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"))
  const field = (id: string, label: string, control: React.ReactNode, f: string, note?: string | null) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {control}
      {err(f) ? <p role="alert" className="text-sm text-destructive">{err(f)}</p> : note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )
  const pre = row?.id ?? "new"

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await saveAssignment({ id: row?.id, userId, ...v })
          if (!r.ok) return setError({ field: r.field, message: r.error.message })
          toast.success("Đã lưu phân công")
          onDone()
        })
      }}
    >
      {field(`as-${pre}-company`, "Công ty", (
        <select id={`as-${pre}-company`} value={v.companyId} className={selectClass} aria-invalid={!!err("companyId") || undefined}
          onChange={(e) => setV({ ...v, companyId: e.target.value, departmentId: null })}>
          {org.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ), "companyId")}
      {field(`as-${pre}-dept`, "Phòng ban / bộ phận", (
        <select id={`as-${pre}-dept`} value={v.departmentId ?? ""} className={selectClass} aria-invalid={!!err("departmentId") || undefined}
          onChange={(e) => {
            const d = org.departments.find((x) => x.id === e.target.value)
            const head = d?.headId ?? (d?.parentId ? org.departments.find((x) => x.id === d.parentId)?.headId : null)
            const suggest = head && head !== userId && !v.managerId ? head : null
            setV({ ...v, departmentId: e.target.value || null, ...(suggest ? { managerId: suggest } : {}) })
            setHint(suggest ? `Đã gợi ý trưởng phòng ${people.find((p) => p.id === suggest)?.name.split(" — ")[0]} làm quản lý — đổi được.` : null)
          }}>
          <option value="">— Chọn phòng ban —</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      ), "departmentId", departments.length === 0 ? "Công ty này chưa có phòng ban — thêm ở mục Tổ chức." : null)}
      {field(`as-${pre}-position`, "Vị trí", (
        <select id={`as-${pre}-position`} value={v.positionId ?? ""} className={selectClass} aria-invalid={!!err("positionId") || undefined}
          onChange={(e) => setV({ ...v, positionId: e.target.value || null })}>
          <option value="">— Chọn vị trí —</option>
          {org.positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      ), "positionId")}
      {field(`as-${pre}-manager`, "Quản lý trực tiếp — người duyệt đơn", (
        <select id={`as-${pre}-manager`} value={v.managerId ?? ""} className={selectClass} aria-invalid={!!err("managerId") || undefined}
          onChange={(e) => (setV({ ...v, managerId: e.target.value || null }), setHint(null))}>
          <option value="">— Không có —</option>
          {people.filter((p) => p.id !== userId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      ), "managerId", hint)}
      <div className="grid gap-3 sm:grid-cols-2">
        {field(`as-${pre}-type`, "Loại hình lao động", (
          <select id={`as-${pre}-type`} value={v.employmentType} className={selectClass}
            onChange={(e) => setV({ ...v, employmentType: e.target.value as EmploymentType })}>
            {(Object.keys(EMPLOYMENT) as EmploymentType[]).map((t) => <option key={t} value={t}>{EMPLOYMENT[t]}</option>)}
          </select>
        ), "employmentType")}
        {field(`as-${pre}-start`, "Ngày vào làm", (
          <Input id={`as-${pre}-start`} type="date" value={v.startDate ?? ""} className="h-9" onChange={(e) => setV({ ...v, startDate: e.target.value || null })} />
        ), "startDate")}
      </div>
      {field(`as-${pre}-loc`, "Nơi làm việc", (
        <select id={`as-${pre}-loc`} value={v.workLocationId ?? ""} className={selectClass} onChange={(e) => setV({ ...v, workLocationId: e.target.value || null })}>
          <option value="">— Không ghi —</option>
          {org.workLocations.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      ), "workLocationId")}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primary" checked={v.isPrimary} disabled={only} onChange={(e) => setV({ ...v, isPrimary: e.target.checked })} />
        Phân công chính (hiển thị, bảng công)
      </label>
      {err("isPrimary") && <p role="alert" className="text-sm text-destructive">{err("isPrimary")}</p>}
      {error && !["companyId", "departmentId", "positionId", "managerId", "isPrimary", "startDate", "workLocationId"].includes(error.field ?? "") && (
        <p role="alert" className="text-sm text-destructive">{error.message}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>Lưu phân công</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={pending}>Hủy</Button>
      </div>
    </form>
  )
}

/** SCR-024 — ngăn bên phải: hồ sơ (mã NV, miễn chấm công, hoàn tất onboarding) + danh sách phân công. */
function EmployeeSheet({ row, org, people, onDone }: { row: EmployeeRow; org: Organization; people: Person[]; onDone: () => void }) {
  const [code, setCode] = useState(row.employeeCode ?? "")
  const [exempt, setExempt] = useState(row.attendanceExempt)
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<FormError>(null)
  const [pending, start] = useTransition()
  const name = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? null
  const onboarded = !!row.onboardedAt

  const submit = (complete: boolean) => {
    setError(null)
    start(async () => {
      const r = await updateEmployee({ userId: row.id, employeeCode: code || null, attendanceExempt: exempt, complete })
      if (!r.ok) return setError({ field: r.field, message: r.error.message })
      toast.success(complete && !onboarded ? `Đã hoàn tất onboarding ${row.fullName}` : `Đã lưu ${row.fullName}`)
      onDone()
    })
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Phân công ({row.assignments.length})</h3>
          {editing !== "new" && (
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> Thêm phân công
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Một người có thể thuộc nhiều công ty, nhiều vị trí; mỗi phân công có quản lý trực tiếp riêng — ai cũng duyệt được đơn.</p>
        {row.assignments.length === 0 && editing !== "new" && <p className="text-sm text-muted-foreground">Chưa có phân công nào.</p>}
        {row.assignments.map((a) =>
          editing === a.id ? (
            <AssignmentForm key={a.id} userId={row.id} row={a} org={org} people={people} only={row.assignments.length === 1} onDone={onDone} onCancel={() => setEditing(null)} />
          ) : (
            <div key={a.id} className="flex items-start gap-2 rounded-xl border p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-medium">
                  {name(org.positions, a.positionId) ?? "Chưa có vị trí"} · {name(org.companies, a.companyId)}
                  {a.isPrimary && <Badge variant="info"><Star className="size-3" aria-hidden /> Chính</Badge>}
                </p>
                <p className="text-muted-foreground">{deptLabel(org, a.departmentId) ?? "Chưa có phòng ban"} · {EMPLOYMENT[a.employmentType]}</p>
                <p className={a.managerId ? "" : "text-muted-foreground"}>Quản lý: {name(people, a.managerId)?.split(" — ")[0] ?? "chưa có"}</p>
              </div>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Sửa phân công" onClick={() => setEditing(a.id)}><Pencil aria-hidden /></Button>
              <Button
                type="button" size="icon-sm" variant="ghost" aria-label="Xoá phân công" disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteAssignment({ id: a.id })
                    if (!r.ok) return void toast.error(r.error.message)
                    toast.success("Đã xoá phân công")
                    onDone()
                  })
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ),
        )}
        {editing === "new" && (
          <AssignmentForm userId={row.id} row={null} org={org} people={people} only={row.assignments.length === 0} onDone={onDone} onCancel={() => setEditing(null)} />
        )}
      </section>

      <section className="flex flex-col gap-3 border-t pt-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="emp-code">Mã nhân viên (không bắt buộc)</Label>
          <Input id="emp-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={30} placeholder="VD: FD.123" className="h-9"
            aria-invalid={error?.field === "employeeCode" || undefined} />
          {error?.field === "employeeCode" && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        </div>
        <label htmlFor="emp-exempt" className="flex cursor-pointer items-start gap-3 rounded-xl border p-3">
          <input id="emp-exempt" type="checkbox" checked={exempt} onChange={(e) => setExempt(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Miễn chấm công {row.isBod && <Badge variant="secondary">BOD</Badge>}</span>
            <span className="text-xs text-muted-foreground">
              BOD được miễn tự động khi Admin gán vai trò. Người được miễn không chấm công, không tính điểm, không có trong bảng công, hạng,
              vinh danh; vẫn dùng các chức năng theo vai trò.
            </span>
          </span>
        </label>
        {error && error.field !== "employeeCode" && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        <div className="flex gap-2">
          {!onboarded && <Button type="button" variant="outline" disabled={pending} onClick={() => submit(false)}>Lưu nháp</Button>}
          <Button type="button" className="flex-1" disabled={pending} onClick={() => submit(!onboarded)}>
            {onboarded ? "Lưu hồ sơ" : "Hoàn tất onboarding"}
          </Button>
        </div>
      </section>
    </div>
  )
}

/** SCR-024 — danh sách nhân viên; bấm một dòng mở hồ sơ + phân công. Dòng của chính HR khoá (BR-001). */
export function EmployeeList({ rows, org, people, meId }: { rows: EmployeeRow[]; org: Organization; people: Person[]; meId: string }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows.find((r) => r.id === openId) ?? null
  const name = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name
  return (
    <>
      <ul className="flex flex-col divide-y">
        {rows.map((r) => {
          const isMe = r.id === meId
          const primary = r.assignments[0]
          const parts = primary ? [name(org.companies, primary.companyId), deptLabel(org, primary.departmentId), name(org.positions, primary.positionId)].filter(Boolean) : []
          return (
            <li key={r.id}>
              <button
                type="button"
                disabled={isMe}
                onClick={() => setOpenId(r.id)}
                className="flex w-full items-center gap-3 py-3 text-left disabled:cursor-not-allowed hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium">
                    {r.fullName}
                    {!r.onboardedAt ? <Badge variant="warning">Chờ onboarding</Badge> : !r.hasDevice && !r.attendanceExempt && <Badge variant="info">Chưa đăng ký thiết bị</Badge>}
                    {r.attendanceExempt && <Badge variant="secondary">Miễn chấm công</Badge>}
                    {r.assignments.length > 1 && <Badge variant="secondary">{r.assignments.length} phân công</Badge>}
                    {r.reportCount > 0 && <Badge variant="secondary">Quản lý {r.reportCount} người</Badge>}
                    {r.disabled && <Badge variant="destructive">Đã khoá</Badge>}
                    {isMe && <Badge variant="secondary">Bạn — HR khác sửa</Badge>}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">{r.email}{r.employeeCode ? ` · ${r.employeeCode}` : ""}</span>
                  <span className="block truncate text-sm">
                    {parts.length ? parts.join(" · ") : <span className="text-muted-foreground">Chưa có phân công</span>}
                    {primary && (
                      <>
                        {" · "}
                        <span className={primary.managerId ? "" : "text-muted-foreground"}>Quản lý: {name(people, primary.managerId)?.split(" — ")[0] ?? "chưa có"}</span>
                      </>
                    )}
                  </span>
                </span>
                {!isMe && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.onboardedAt ? "Hồ sơ nhân viên" : "Onboarding"} — {open.fullName}</SheetTitle>
                <SheetDescription>
                  {open.email}. {open.onboardedAt ? "Đổi quản lý: đơn đang chờ chuyển sang quản lý mới." : "Thêm phân công rồi bấm Hoàn tất — nhân viên đăng ký thiết bị chấm công và chờ HR duyệt."}
                </SheetDescription>
              </SheetHeader>
              <EmployeeSheet key={open.id + open.assignments.map((a) => a.id + a.managerId + a.isPrimary).join()} row={open} org={org} people={people} onDone={() => setOpenId(open.id)} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
