import "server-only"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { calendarMap } from "./calendar"
import { computeDay, type DayEvent, type DayResult } from "./engine/compute-day"
import { addDays } from "./engine/workday"

/**
 * FR-011 — trạng thái nhiều ngày của một người (tính khi đọc — ADR-007). Dùng cho chuỗi (FR-016), lịch công (FR-035) …
 * Ngày là "YYYY-MM-DD" theo giờ VN (BR-031); `today` truyền vào để test được và để biết ngày đã kết thúc chưa.
 */

type Client = Tx | typeof db

const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

/** Mọi ngày trong [from, to] (bao gồm hai đầu). */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 1000; d = addDays(d, 1)) out.push(d)
  return out
}

export async function computeDays(
  client: Client,
  input: { userId: string; from: string; to: string; today: string; timeZone: string },
): Promise<DayResult[]> {
  const { userId, from, to, today, timeZone } = input
  if (from > to) return []
  const [events, calendar, user] = await Promise.all([
    client.attendanceEvent.findMany({
      where: { userId, voidedAt: null, workDate: { gte: toDate(from), lte: toDate(to) } },
      select: { kind: true, occurredAt: true, source: true, workDate: true },
    }),
    calendarMap(client, from, to),
    client.user.findUnique({ where: { id: userId }, select: { noSuitableDevice: true } }),
  ])
  const byDate = new Map<string, DayEvent[]>()
  for (const e of events) {
    const key = toYmd(e.workDate!)
    const list = byDate.get(key) ?? []
    list.push({ kind: e.kind, occurredAt: e.occurredAt, source: e.source })
    byDate.set(key, list)
  }
  return dateRange(from, to).map((date) =>
    computeDay({
      date, today, timeZone, calendar: calendar.get(date) ?? null, events: byDate.get(date) ?? [],
      noSuitableDevice: !!user?.noSuitableDevice,
    }),
  )
}

/** Ngày bắt đầu tính chuỗi / hạng: ngày bắt đầu dùng app, hoặc ngày chấm sớm nhất nếu sớm hơn (BR-015). */
export async function firstDayOf(client: Client, userId: string): Promise<string | null> {
  const [user, first] = await Promise.all([
    client.user.findUnique({ where: { id: userId }, select: { firstSeenOn: true } }),
    client.attendanceEvent.findFirst({ where: { userId, voidedAt: null }, orderBy: { occurredAt: "asc" }, select: { workDate: true } }),
  ])
  const candidates = [user?.firstSeenOn, first?.workDate].filter((d): d is Date => !!d).map(toYmd)
  return candidates.length ? candidates.sort()[0]! : null
}
