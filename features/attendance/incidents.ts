import "server-only"
import { parseHm } from "@/features/requests/engine/requests"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { FieldError } from "@/lib/errors"
import { localTime, startOfLocalDay } from "@/lib/time"
import { lockUser, type Tx } from "@/lib/transaction"
import { DEFAULT_WORK_RULES, formatHm, minuteOfDay, type WorkRules } from "./engine/work-minutes"
import { isLocked, lockedThrough } from "./engine/timesheet"
import { addDays, formatYmd, isYmd } from "./engine/workday"
import { rulesFor } from "./work-rules"
import { PAGE_SIZE } from "@/lib/pagination"

/**
 * MOD-02 — sự cố chấm công + bù hàng loạt (FR-028, BR-024; API-026; SCR-014). Một transaction: tạo `incidents`
 * (+ `incident_users` khi phạm vi danh sách), chèn sự kiện `source = INCIDENT` theo giờ HR xác nhận (mặc định 08:30 / 17:30).
 * Ngày có ·SC: không tính hạn mức bù công, giữ chuỗi; không quay bù hộp điểm (A.14). Khoá `users` theo id tăng dần (§4.8).
 */

type Client = Tx | typeof db
type Actor = { id: string }

export const DEFAULT_IN = "08:30"
export const DEFAULT_OUT = "17:30"
/** Khai báo sự cố lùi tối đa 31 ngày [Giả định] */
export const INCIDENT_BACKDATE_DAYS = 31

export type IncidentInput = {
  date: string
  startTime: string
  endTime: string
  scope: "ALL" | "LIST"
  userIds?: string[]
  /** Giờ bù vào / ra ("HH:mm"); trống = không bù chiều đó */
  inTime?: string | null
  outTime?: string | null
  description: string
}

/** Lỗi theo trường (AC-095 "báo lỗi tại trường"). */
export { FieldError }

export function incidentError(i: IncidentInput, today: string, nowMinute: number, rules: WorkRules = DEFAULT_WORK_RULES): FieldError | null {
  if (!isYmd(i.date)) return new FieldError("date", "Vui lòng chọn ngày xảy ra sự cố")
  if (i.date > today) return new FieldError("date", "Không khai báo sự cố cho ngày chưa tới")
  if (i.date < addDays(today, -INCIDENT_BACKDATE_DAYS)) return new FieldError("date", `Chỉ khai báo sự cố trong ${INCIDENT_BACKDATE_DAYS} ngày gần nhất`)
  const start = parseHm(i.startTime), end = parseHm(i.endTime)
  if (start === null) return new FieldError("startTime", "Vui lòng nhập giờ bắt đầu")
  if (end === null) return new FieldError("endTime", "Vui lòng nhập giờ kết thúc")
  if (end <= start) return new FieldError("endTime", "Giờ kết thúc phải sau giờ bắt đầu")
  const inMin = i.inTime ? parseHm(i.inTime) : null, outMin = i.outTime ? parseHm(i.outTime) : null
  if (i.inTime && inMin === null) return new FieldError("inTime", "Giờ không hợp lệ")
  if (i.outTime && outMin === null) return new FieldError("outTime", "Giờ không hợp lệ")
  if (inMin === null && outMin === null) return new FieldError("inTime", "Nhập ít nhất giờ bù vào hoặc giờ bù ra")
  for (const [f, m] of [["inTime", inMin], ["outTime", outMin]] as const) {
    if (m !== null && (m < rules.checkOpen || m > rules.checkClose)) return new FieldError(f, `Giờ phải trong ${formatHm(rules.checkOpen)}–${formatHm(rules.checkClose)}`)
    if (m !== null && i.date === today && m > nowMinute) return new FieldError(f, "Giờ bù chưa tới")
  }
  if (inMin !== null && outMin !== null && inMin >= outMin) return new FieldError("outTime", "Giờ bù ra phải sau giờ bù vào")
  if (!i.description.trim()) return new FieldError("description", "Vui lòng mô tả sự cố")
  if (i.scope === "LIST" && !i.userIds?.length) return new FieldError("userIds", "Chọn ít nhất một người bị ảnh hưởng")
  return null
}

/** API-026 createIncident — trả số người được bù. */
export async function createIncident(tx: Tx, actor: Actor, input: IncidentInput, opts: { today: string; timeZone: string; now?: Date }) {
  const now = opts.now ?? new Date()
  const err = incidentError(input, opts.today, minuteOfDay(now, opts.timeZone), isYmd(input.date) ? await rulesFor(tx, input.date) : DEFAULT_WORK_RULES)
  if (err) throw err
  // BR-036 — kỳ đã chốt công ngày 27 thì không bù hàng loạt nữa
  if (isLocked(input.date, opts.today)) throw new FieldError("date", `Kỳ công đến ${formatYmd(lockedThrough(opts.today), false)} đã chốt — chọn ngày sau đó`)
  const dayStart = startOfLocalDay(input.date, opts.timeZone)!
  const at = (hm: string) => new Date(dayStart.getTime() + parseHm(hm)! * 60_000)
  const inAt = input.inTime ? at(input.inTime) : null
  const outAt = input.outTime ? at(input.outTime) : null

  const people = await tx.user.findMany({
    where: { attendanceExempt: false, ...(input.scope === "LIST" ? { id: { in: input.userIds } } : {}) },
    select: { id: true }, orderBy: { id: "asc" },
  })
  if (input.scope === "LIST" && people.length === 0) throw new FieldError("userIds", "Chọn ít nhất một người bị ảnh hưởng")
  for (const p of people) await lockUser(tx, p.id) // id tăng dần — tránh deadlock

  const incident = await tx.incident.create({
    data: {
      startsAt: at(input.startTime), endsAt: at(input.endTime), scope: input.scope, description: input.description.trim(), createdById: actor.id,
      ...(input.scope === "LIST" ? { users: { create: people.map((p) => ({ userId: p.id })) } } : {}),
    },
  })

  const workDate = new Date(`${input.date}T00:00:00.000Z`)
  const events = await tx.attendanceEvent.findMany({
    where: { userId: { in: people.map((p) => p.id) }, workDate, voidedAt: null },
    select: { id: true, userId: true, kind: true, occurredAt: true },
  })
  const affected: string[] = []
  for (const p of people) {
    const mine = events.filter((e) => e.userId === p.id)
    const firstIn = mine.filter((e) => e.kind === "IN").sort((a, b) => +a.occurredAt - +b.occurredAt)[0]
    const hasOut = mine.some((e) => e.kind === "OUT")
    let touched = false
    // Vào: chưa có → bù; có nhưng muộn hơn giờ HR xác nhận (do sự cố) → thay bằng giờ xác nhận
    if (inAt && (!firstIn || firstIn.occurredAt > inAt)) {
      if (firstIn) await tx.attendanceEvent.update({ where: { id: firstIn.id }, data: { voidedAt: now, voidedById: actor.id } })
      await tx.attendanceEvent.create({
        data: { userId: p.id, kind: "IN", occurredAt: inAt, source: "INCIDENT", createdById: actor.id, reason: input.description.trim(), incidentId: incident.id },
      })
      touched = true
    }
    // Ra: chỉ bù khi chưa có lần ra (không đè giờ ra thật) và đã có lần vào
    if (outAt && !hasOut && (firstIn || inAt)) {
      await tx.attendanceEvent.create({
        data: { userId: p.id, kind: "OUT", occurredAt: outAt, source: "INCIDENT", createdById: actor.id, reason: input.description.trim(), incidentId: incident.id },
      })
      touched = true
    }
    if (touched) affected.push(p.id)
  }

  await writeAudit(tx, {
    actorId: actor.id, action: "incident.create", targetType: "incident", targetId: incident.id,
    after: { date: input.date, startTime: input.startTime, endTime: input.endTime, scope: input.scope, inTime: input.inTime ?? null, outTime: input.outTime ?? null, affected: affected.length },
    reason: input.description.trim(),
  })

  // FR-016 — ngày đã qua: bù có thể nối lại chuỗi → trả mốc còn thiếu ngay (hôm nay thì trả ở lần chấm ra)
  if (input.date < opts.today) {
    const { payMilestones } = await import("@/features/rewards/streak")
    for (const id of affected) await payMilestones(tx, { userId: id, today: opts.today, timeZone: opts.timeZone })
  }
  return { incidentId: incident.id, affected: affected.length }
}

/** SCR-014 — số sự cố (phân trang). */
export const countIncidents = (client: Client) => client.incident.count()

/** SCR-014 — sự cố mới nhất trước, 20 dòng / trang (quy ước lib/pagination.ts). */
export async function listIncidents(client: Client, timeZone: string, page = 1) {
  const rows = await client.incident.findMany({
    orderBy: { startsAt: "desc" }, skip: (page - 1) * PAGE_SIZE.table, take: PAGE_SIZE.table,
    select: {
      id: true, startsAt: true, endsAt: true, scope: true, description: true, createdAt: true,
      createdBy: { select: { fullName: true } }, _count: { select: { users: true } },
      events: { select: { userId: true } },
    },
  })
  return rows.map((r) => ({
    id: r.id, startsAt: r.startsAt, endsAt: r.endsAt, scope: r.scope, description: r.description, createdAt: r.createdAt,
    createdBy: r.createdBy.fullName, listed: r._count.users, affected: new Set(r.events.map((e) => e.userId)).size,
    window: `${localTime(r.startsAt, timeZone)}–${localTime(r.endsAt, timeZone)}`,
  }))
}
