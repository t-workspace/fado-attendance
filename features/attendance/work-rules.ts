import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError, FieldError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"
import { isYmd } from "./engine/workday"
import { defaultRulesFor, formatHm, workRulesError, type WorkRules } from "./engine/work-minutes"

/**
 * M12-02 — giờ làm việc HR cấu hình (SCR-023, BR-007 / BR-008 sửa 14/11). Mỗi bộ có ngày hiệu lực; ngày D dùng bộ có
 * `effective_from` lớn nhất ≤ D, nên đổi giờ không làm thay đổi công của ngày đã qua (tính khi đọc — ADR-007).
 * Bảng rất nhỏ (vài dòng) → đọc cả bảng một lần mỗi yêu cầu.
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

export const RULE_FIELDS = ["checkOpen", "workStart", "lateLimit", "lunchStart", "lunchEnd", "workEnd", "checkClose"] as const satisfies readonly (keyof WorkRules)[]

export type WorkScheduleRow = WorkRules & {
  id: string
  effectiveFrom: string
  note: string | null
  createdAt: Date
  createdByName: string | null
}

const pick = (r: WorkRules): WorkRules => ({
  checkOpen: r.checkOpen, workStart: r.workStart, lateLimit: r.lateLimit,
  lunchStart: r.lunchStart, lunchEnd: r.lunchEnd, workEnd: r.workEnd, checkClose: r.checkClose,
})

/** Mọi bộ giờ, cũ → mới. */
export async function workSchedules(client: Client): Promise<WorkScheduleRow[]> {
  const rows = await client.workSchedule.findMany({ orderBy: { effectiveFrom: "asc" }, include: { createdBy: { select: { fullName: true } } } })
  return rows.map((r) => ({ ...pick(r), id: r.id, effectiveFrom: toYmd(r.effectiveFrom), note: r.note, createdAt: r.createdAt, createdByName: r.createdBy?.fullName ?? null }))
}

/** Bộ giờ áp dụng cho `date` (danh sách cũ → mới); chưa có bộ nào → mặc định theo ngày. */
export function rulesAt(rows: (WorkRules & { effectiveFrom: string })[], date: string): WorkRules {
  let found: WorkRules | null = null
  for (const r of rows) if (r.effectiveFrom <= date) found = r
  return found ? pick(found) : defaultRulesFor(date)
}

/** Hàm tra bộ giờ theo ngày (đọc bảng một lần) — dùng cho tính nhiều ngày. */
export async function rulesResolver(client: Client): Promise<(date: string) => WorkRules> {
  const rows = await workSchedules(client)
  return (date) => rulesAt(rows, date)
}

export async function rulesFor(client: Client, date: string): Promise<WorkRules> {
  return (await rulesResolver(client))(date)
}

export type SaveWorkScheduleInput = WorkRules & { effectiveFrom: string; note?: string | null }

/**
 * API-055 saveWorkSchedule (HR — PER-011). Ngày hiệu lực từ hôm nay trở đi (không sửa giờ của ngày đã qua); cùng ngày
 * hiệu lực → sửa bộ đó. Ghi nhật ký cũ → mới.
 */
export async function saveWorkSchedule(tx: Tx, actor: { id: string }, input: SaveWorkScheduleInput, today: string) {
  if (!isYmd(input.effectiveFrom)) throw new FieldError("effectiveFrom", "Vui lòng chọn ngày áp dụng")
  if (input.effectiveFrom < today) throw new FieldError("effectiveFrom", "Ngày áp dụng phải từ hôm nay trở đi — giờ của ngày đã qua giữ nguyên")
  const rules = pick(input)
  const err = workRulesError(rules)
  if (err) throw new FieldError(err.field, err.message)
  const note = input.note?.trim() || null
  if (note && note.length > 500) throw new FieldError("note", "Ghi chú tối đa 500 ký tự")

  const before = await tx.workSchedule.findUnique({ where: { effectiveFrom: toDate(input.effectiveFrom) } })
  const row = await tx.workSchedule.upsert({
    where: { effectiveFrom: toDate(input.effectiveFrom) },
    create: { ...rules, effectiveFrom: toDate(input.effectiveFrom), note, createdById: actor.id },
    update: { ...rules, note, createdById: actor.id },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: before ? "work_schedule.update" : "work_schedule.create", targetType: "work_schedule", targetId: row.id,
    before: before ? describe({ ...pick(before), effectiveFrom: input.effectiveFrom }) : undefined,
    after: describe({ ...rules, effectiveFrom: input.effectiveFrom }),
    reason: note,
  })
  return { id: row.id, effectiveFrom: input.effectiveFrom }
}

/** API-056 deleteWorkSchedule — chỉ bộ chưa tới ngày áp dụng. */
export async function deleteWorkSchedule(tx: Tx, actor: { id: string }, id: string, today: string) {
  const row = await tx.workSchedule.findUnique({ where: { id } })
  if (!row) throw new AppError("NOT_FOUND", "Không tìm thấy bộ giờ")
  const from = toYmd(row.effectiveFrom)
  if (from <= today) throw new AppError("INVALID_STATE", "Chỉ xoá được bộ giờ chưa tới ngày áp dụng")
  await tx.workSchedule.delete({ where: { id } })
  await writeAudit(tx, {
    actorId: actor.id, action: "work_schedule.delete", targetType: "work_schedule", targetId: id,
    before: describe({ ...pick(row), effectiveFrom: from }),
  })
  return { ok: true as const }
}

/** Nhật ký dễ đọc: "08:30" thay vì 510. */
function describe(r: WorkRules & { effectiveFrom: string }) {
  return {
    effectiveFrom: r.effectiveFrom,
    ...Object.fromEntries(RULE_FIELDS.map((k) => [k, formatHm(r[k])])),
  }
}
