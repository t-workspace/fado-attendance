"use client"

import { useState, useTransition } from "react"
import { ChevronRight } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { updateEmployee } from "../employee-actions"
import type { EmployeeRow, Organization } from "../employees"

const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30"

type Person = { id: string; name: string }
type Values = Pick<EmployeeRow, "companyId" | "departmentId" | "positionId" | "managerId" | "employeeCode" | "attendanceExempt">

/**
 * SCR-024 — form onboarding trong ngăn bên phải (FR-048, API-058). Chọn phòng ban mà chưa có manager → gợi ý trưởng phòng.
 * "Hoàn tất onboarding" bắt buộc đủ công ty, phòng ban, vị trí, manager (BOD / người miễn chấm công được trống manager) — BR-035.
 * "Miễn chấm công" (ADR-016 sửa 18/11/2026): HR bật cho từng người — không chấm, không điểm, không vào bảng công.
 */
function OnboardingForm({ row, org, people, onDone }: { row: EmployeeRow; org: Organization; people: Person[]; onDone: () => void }) {
  const [v, setValues] = useState<Values>({
    companyId: row.companyId, departmentId: row.departmentId, positionId: row.positionId, managerId: row.managerId,
    employeeCode: row.employeeCode, attendanceExempt: row.attendanceExempt,
  })
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  /** Đổi giá trị; ô đang báo lỗi được sửa thì bỏ dòng lỗi */
  const setV = (next: Values) => {
    setValues(next)
    const f = error?.field as keyof Values | undefined
    if (f && f in next && next[f] !== v[f]) setError(null)
  }
  const [hint, setHint] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const departments = org.departments.filter((d) => d.companyId === v.companyId)
  const onboarded = !!row.onboardedAt
  const err = (f: string) => (error?.field === f ? error.message : null)

  function submit(complete: boolean) {
    setError(null)
    start(async () => {
      const r = await updateEmployee({ userId: row.id, ...v, complete })
      if (!r.ok) return setError({ field: r.field, message: r.error.message })
      toast.success(complete ? `Đã hoàn tất onboarding ${row.fullName}` : `Đã lưu ${row.fullName}`)
      onDone()
    })
  }

  const field = (id: string, label: string, control: React.ReactNode, f: string, note?: string | null) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {control}
      {err(f) ? <p role="alert" className="text-sm text-destructive">{err(f)}</p> : note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )

  return (
    <form
      className="flex flex-1 flex-col gap-4 overflow-y-auto px-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit(!onboarded)
      }}
    >
      {field(
        "ob-company",
        "Công ty",
        <select
          id="ob-company"
          value={v.companyId ?? ""}
          onChange={(e) => setV({ ...v, companyId: e.target.value || null, departmentId: null })}
          aria-invalid={!!err("companyId") || undefined}
          className={selectClass}
        >
          <option value="">— Chọn công ty —</option>
          {org.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>,
        "companyId",
      )}
      {field(
        "ob-department",
        "Phòng ban",
        <select
          id="ob-department"
          value={v.departmentId ?? ""}
          disabled={!v.companyId}
          onChange={(e) => {
            const d = org.departments.find((x) => x.id === e.target.value)
            const suggest = d?.headId && d.headId !== row.id && !v.managerId ? d.headId : null
            setV({ ...v, departmentId: e.target.value || null, ...(suggest ? { managerId: suggest } : {}) })
            setHint(suggest ? `Đã gợi ý trưởng phòng ${d!.headName} làm manager — đổi được.` : null)
          }}
          aria-invalid={!!err("departmentId") || undefined}
          className={selectClass}
        >
          <option value="">{v.companyId ? "— Chọn phòng ban —" : "Chọn công ty trước"}</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>,
        "departmentId",
        v.companyId && departments.length === 0 ? "Công ty này chưa có phòng ban — thêm ở mục Tổ chức." : null,
      )}
      {field(
        "ob-position",
        "Vị trí",
        <select
          id="ob-position"
          value={v.positionId ?? ""}
          onChange={(e) => setV({ ...v, positionId: e.target.value || null })}
          aria-invalid={!!err("positionId") || undefined}
          className={selectClass}
        >
          <option value="">— Chọn vị trí —</option>
          {org.positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>,
        "positionId",
      )}
      {field(
        "ob-manager",
        row.isBod || v.attendanceExempt ? "Manager (không bắt buộc)" : "Manager — người duyệt đơn",
        <select
          id="ob-manager"
          value={v.managerId ?? ""}
          onChange={(e) => {
            setV({ ...v, managerId: e.target.value || null })
            setHint(null)
          }}
          aria-invalid={!!err("managerId") || undefined}
          className={selectClass}
        >
          <option value="">— Chọn manager —</option>
          {people.filter((p) => p.id !== row.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>,
        "managerId",
        hint,
      )}
      {field(
        "ob-code",
        "Mã nhân viên (không bắt buộc)",
        <Input
          id="ob-code"
          value={v.employeeCode ?? ""}
          onChange={(e) => setV({ ...v, employeeCode: e.target.value || null })}
          maxLength={30}
          placeholder="VD: FD0123"
          aria-invalid={!!err("employeeCode") || undefined}
          className="h-9"
        />,
        "employeeCode",
      )}
      <label htmlFor="ob-exempt" className="flex cursor-pointer items-start gap-3 rounded-xl border p-3">
        <input
          id="ob-exempt"
          type="checkbox"
          checked={v.attendanceExempt}
          onChange={(e) => setV({ ...v, attendanceExempt: e.target.checked })}
          className="mt-0.5 size-4 accent-primary"
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">Miễn chấm công</span>
          <span className="text-xs text-muted-foreground">
            Không chấm công, không tính điểm, không có trong bảng công, hạng, vinh danh. Vẫn dùng được các chức năng theo vai trò
            (xem nhân viên, duyệt đơn, báo cáo…).
          </span>
        </span>
      </label>
      {error && !error.field && <p role="alert" className="text-sm text-destructive">{error.message}</p>}

      <SheetFooter className="mt-auto flex-row gap-2 px-0 pb-4">
        {!onboarded && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => submit(false)}>
            Lưu nháp
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={pending}>
          {onboarded ? "Lưu" : "Hoàn tất onboarding"}
        </Button>
      </SheetFooter>
    </form>
  )
}

/** SCR-024 — danh sách nhân viên; bấm một dòng mở form onboarding. Dòng của chính HR khoá (BR-001). */
export function EmployeeList({ rows, org, people, meId }: { rows: EmployeeRow[]; org: Organization; people: Person[]; meId: string }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows.find((r) => r.id === openId) ?? null
  const name = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name
  return (
    <>
      <ul className="flex flex-col divide-y">
        {rows.map((r) => {
          const isMe = r.id === meId
          const parts = [name(org.companies, r.companyId), name(org.departments, r.departmentId), name(org.positions, r.positionId)].filter(Boolean)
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
                    {!r.onboardedAt ? <Badge variant="warning">Chờ onboarding</Badge> : !r.hasDevice && <Badge variant="info">Chưa đăng ký thiết bị</Badge>}
                    {r.attendanceExempt && <Badge variant="secondary">Miễn chấm công</Badge>}
                    {r.reportCount > 0 && <Badge variant="secondary">Manager của {r.reportCount} người</Badge>}
                    {isMe && <Badge variant="secondary">Bạn — HR khác sửa</Badge>}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">{r.email}{r.employeeCode ? ` · ${r.employeeCode}` : ""}</span>
                  <span className="block truncate text-sm">
                    {parts.length ? parts.join(" · ") : <span className="text-muted-foreground">Chưa có công ty / phòng ban / vị trí</span>}
                    {" · "}
                    <span className={r.managerId ? "" : "text-muted-foreground"}>Manager: {name(people, r.managerId)?.split(" — ")[0] ?? "chưa có"}</span>
                  </span>
                </span>
                {!isMe && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle>{open.onboardedAt ? "Thông tin nhân viên" : "Onboarding"} — {open.fullName}</SheetTitle>
                <SheetDescription>
                  {open.email}. {open.onboardedAt ? "Đổi manager: đơn đang chờ chuyển sang manager mới." : "Hoàn tất xong, nhân viên đăng ký thiết bị chấm công và chờ HR duyệt."}
                </SheetDescription>
              </SheetHeader>
              <OnboardingForm key={open.id} row={open} org={org} people={people} onDone={() => setOpenId(null)} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
