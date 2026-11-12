import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"
import { calendarKindError, isYmd, type CalendarEntry, type CalendarKind } from "./engine/workday"

/**
 * FR-012 — lịch làm việc (`calendar_days`): ngày lễ, nghỉ bù, làm bù (BR-009). Trạng thái ngày tính khi đọc (ADR-007),
 * nên sửa lịch là các ngày bị ảnh hưởng được tính lại ngay (UC-008 bước 4).
 */

type Client = Tx | typeof db
export type CalendarDayRow = { date: string; kind: CalendarKind; name: string }

/** Cột `date` (@db.Date) ↔ "YYYY-MM-DD". */
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

/** Các ngày đặc biệt trong khoảng [from, to] ("YYYY-MM-DD") → map theo ngày, cho `computeDay`. */
export async function calendarMap(client: Client, from: string, to: string): Promise<Map<string, CalendarEntry>> {
  const rows = await client.calendarDay.findMany({ where: { date: { gte: toDate(from), lte: toDate(to) } } })
  return new Map(rows.map((r) => [toYmd(r.date), { kind: r.kind, name: r.name }]))
}

export async function calendarEntry(client: Client, ymd: string): Promise<CalendarEntry | null> {
  const r = await client.calendarDay.findUnique({ where: { date: toDate(ymd) } })
  return r ? { kind: r.kind, name: r.name } : null
}

export async function listCalendarDays(client: Client, year: number): Promise<CalendarDayRow[]> {
  const rows = await client.calendarDay.findMany({
    where: { date: { gte: toDate(`${year}-01-01`), lte: toDate(`${year}-12-31`) } },
    orderBy: { date: "asc" },
  })
  return rows.map((r) => ({ date: toYmd(r.date), kind: r.kind, name: r.name }))
}

const snap = (r: { date: Date; kind: CalendarKind; name: string }) => ({ date: toYmd(r.date), kind: r.kind, name: r.name })

/** API-021 upsertCalendarDay — PER-015 (Admin). Một ngày một dòng: lưu lại cùng ngày là sửa. Ghi nhật ký. */
export async function upsertCalendarDay(tx: Tx, actor: { id: string }, input: CalendarDayRow): Promise<CalendarDayRow> {
  const name = input.name.trim()
  if (!isYmd(input.date)) throw new AppError("VALIDATION_ERROR", "Ngày không hợp lệ")
  if (!name) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập tên ngày (VD Quốc khánh)")
  if (name.length > 100) throw new AppError("VALIDATION_ERROR", "Tên ngày tối đa 100 ký tự")
  const kindError = calendarKindError(input.date, input.kind)
  if (kindError) throw new AppError("VALIDATION_ERROR", kindError)

  const date = toDate(input.date)
  const before = await tx.calendarDay.findUnique({ where: { date } })
  const row = await tx.calendarDay.upsert({ where: { date }, create: { date, kind: input.kind, name }, update: { kind: input.kind, name } })
  await writeAudit(tx, {
    actorId: actor.id, action: "calendar_day.upsert", targetType: "calendar_day", // target_id là uuid — ngày nằm trong before/after
    before: before ? snap(before) : undefined, after: snap(row),
  })
  return snap(row)
}

/** API-022 deleteCalendarDay — PER-015 (Admin). */
export async function deleteCalendarDay(tx: Tx, actor: { id: string }, ymd: string) {
  if (!isYmd(ymd)) throw new AppError("VALIDATION_ERROR", "Ngày không hợp lệ")
  const before = await tx.calendarDay.findUnique({ where: { date: toDate(ymd) } })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy ngày này trong lịch")
  await tx.calendarDay.delete({ where: { date: toDate(ymd) } })
  await writeAudit(tx, { actorId: actor.id, action: "calendar_day.delete", targetType: "calendar_day", before: snap(before) })
  return { ok: true as const }
}
