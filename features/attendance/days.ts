import "server-only"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { approvedDayParts } from "@/features/requests/requests"
import { calendarMap } from "./calendar"
import { computeDay, type DayEvent, type DayResult } from "./engine/compute-day"
import { addDays } from "./engine/workday"
import { rulesResolver } from "./work-rules"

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

type EventRow = { userId: string; kind: DayEvent["kind"]; occurredAt: Date; source: DayEvent["source"]; workDate: Date | null }

function groupEvents(events: EventRow[]) {
  const byKey = new Map<string, DayEvent[]>()
  for (const e of events) {
    const key = `${e.userId}|${toYmd(e.workDate!)}`
    const list = byKey.get(key) ?? []
    list.push({ kind: e.kind, occurredAt: e.occurredAt, source: e.source })
    byKey.set(key, list)
  }
  return byKey
}

/** Đơn nghỉ / WFH đã duyệt của một ngày → tham số `computeDay` (FR-033, BR-033). */
export function requestFlags(parts: Awaited<ReturnType<typeof approvedDayParts>>, key: string) {
  const leave = parts.leave.get(key)
  return {
    leave: leave ? (leave === "FULL" ? ("FULL" as const) : ("HALF" as const)) : null,
    wfh: parts.wfh.get(key) ?? null,
    trip: parts.trip.has(key),
  }
}

export async function computeDays(
  client: Client,
  input: { userId: string; from: string; to: string; today: string; timeZone: string },
): Promise<DayResult[]> {
  const { userId, from, to, today, timeZone } = input
  if (from > to) return []
  const [events, calendar, user, parts, rulesOf] = await Promise.all([
    client.attendanceEvent.findMany({
      where: { userId, voidedAt: null, workDate: { gte: toDate(from), lte: toDate(to) } },
      select: { userId: true, kind: true, occurredAt: true, source: true, workDate: true },
    }),
    calendarMap(client, from, to),
    client.user.findUnique({ where: { id: userId }, select: { noSuitableDevice: true } }),
    approvedDayParts(client, [userId], from, to),
    rulesResolver(client),
  ])
  const byKey = groupEvents(events)
  return dateRange(from, to).map((date) =>
    computeDay({
      date, today, timeZone, calendar: calendar.get(date) ?? null, events: byKey.get(`${userId}|${date}`) ?? [], rules: rulesOf(date),
      noSuitableDevice: !!user?.noSuitableDevice, ...requestFlags(parts, `${userId}|${date}`),
    }),
  )
}

/**
 * Như `computeDays` cho nhiều người trong cùng khoảng [from, to] — 2 truy vấn cho cả công ty (chốt tháng FR-018).
 * Mỗi người chỉ lấy các ngày từ `startFrom` của họ (ngày bắt đầu dùng app).
 */
export async function computeDaysForUsers(
  client: Client,
  input: { users: { id: string; startFrom: string; noSuitableDevice: boolean }[]; from: string; to: string; today: string; timeZone: string },
): Promise<Map<string, DayResult[]>> {
  const { users, from, to, today, timeZone } = input
  const out = new Map<string, DayResult[]>()
  if (!users.length || from > to) return out
  const [events, calendar, parts, rulesOf] = await Promise.all([
    client.attendanceEvent.findMany({
      where: { userId: { in: users.map((u) => u.id) }, voidedAt: null, workDate: { gte: toDate(from), lte: toDate(to) } },
      select: { userId: true, kind: true, occurredAt: true, source: true, workDate: true },
    }),
    calendarMap(client, from, to),
    approvedDayParts(client, users.map((u) => u.id), from, to),
    rulesResolver(client),
  ])
  const byKey = groupEvents(events)
  for (const u of users) {
    const start = u.startFrom > from ? u.startFrom : from
    out.set(
      u.id,
      dateRange(start, to).map((date) =>
        computeDay({
          date, today, timeZone, calendar: calendar.get(date) ?? null, events: byKey.get(`${u.id}|${date}`) ?? [], rules: rulesOf(date),
          noSuitableDevice: u.noSuitableDevice, ...requestFlags(parts, `${u.id}|${date}`),
        }),
      ),
    )
  }
  return out
}

/*
 * "Ngày bắt đầu dùng app" của BR-015 = ngày của lần chấm đầu tiên (mọi nguồn: tự chấm, ngoại lệ, chấm hộ, bù công…),
 * không phải ngày đăng nhập lần đầu (`users.first_seen_on`): ngày đăng nhập để đăng ký thiết bị, chờ HR duyệt mà chưa
 * chấm được không bị tính vắng (PO chốt 13/11/2026). Chưa chấm lần nào → không có ngày nào để tính chuỗi / hạng.
 */

/** `firstDayOf` cho cả công ty (1 truy vấn) — chốt tháng FR-018. Người chưa chấm lần nào không có trong kết quả. */
export async function firstDaysOf(client: Client, userIds: string[]): Promise<Map<string, string>> {
  const firsts = await client.attendanceEvent.groupBy({
    by: ["userId"], where: { userId: { in: userIds }, voidedAt: null }, _min: { workDate: true },
  })
  return new Map(firsts.filter((f) => f._min.workDate).map((f) => [f.userId, toYmd(f._min.workDate!)]))
}

/** Ngày bắt đầu tính chuỗi / hạng (BR-013, BR-015): ngày của lần chấm đầu tiên còn hiệu lực; chưa chấm → null. */
export async function firstDayOf(client: Client, userId: string): Promise<string | null> {
  const first = await client.attendanceEvent.findFirst({
    where: { userId, voidedAt: null }, orderBy: { workDate: "asc" }, select: { workDate: true },
  })
  return first?.workDate ? toYmd(first.workDate) : null
}
