import "server-only"
import { computeDaysForUsers, firstDaysOf } from "@/features/attendance/days"
import { monthEnd, monthStart } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { buildHonorList, type HonorEntry, type HonorList } from "./engine/honors"
import { previewTier, tierStats, type TierValue } from "./engine/tier"
import { ruleSetFor } from "./rules"
import { PRIMARY_ASSIGNMENT_SELECT, primaryUnit } from "@/features/identity/employees"

/**
 * FR-051 — Vinh danh tháng (SCR-026, API-065). Hai phần:
 * - Tháng đã chốt gần nhất: snapshot `monthly_tiers` (FR-018) — "Đã chốt".
 * - Tháng này: hạng tạm tính của cả công ty (cùng cách tính với SCR-006, ADR-007) — "Đang đạt ≥ 90% đúng giờ" (quy tắc v2).
 * Quy tắc hiển thị: BR-037 (`engine/honors.ts`). Mọi người đã đăng nhập đều xem được (chỉ tên + đơn vị, không số liệu cá nhân).
 */

type Client = Tx | typeof db
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

const PERSON = { id: true, fullName: true, honorHidden: true, ...PRIMARY_ASSIGNMENT_SELECT } as const
type Person = { id: string; fullName: string; honorHidden: boolean } & Parameters<typeof primaryUnit>[0]

/** Công ty · phòng ban của phân công chính (ADR-020) */
const unitOf = (p: Person) => {
  const u = primaryUnit(p)
  return [u.company, u.department].filter(Boolean).join(" · ") || null
}

/** `diamondRate`: ngưỡng 💎 của tháng (quy tắc hiệu lực ngày cuối tháng — v2: 0,9) để trang nói đúng tiêu chí */
export type HonorSection = HonorList & { month: string; diamondRate: number }
export type HonorBoard = { current: HonorSection; closed: HonorSection | null }

/** Tháng này, tạm tính: người chấm công (không BOD) đã có lần chấm đầu tiên trước cuối tháng. */
async function currentSection(client: Client, input: { today: string; timeZone: string; meId: string | null }): Promise<HonorSection> {
  const month = monthStart(input.today)
  const end = monthEnd(input.today)
  const [rules, people] = await Promise.all([
    ruleSetFor(client, end), // như khi chốt tháng (closeMonthIn)
    client.user.findMany({ where: { attendanceExempt: false }, select: PERSON }),
  ])
  const firsts = await firstDaysOf(client, people.map((p) => p.id))
  const inMonth = people.filter((p) => (firsts.get(p.id) ?? "9999-12-31") <= end)
  const days = await computeDaysForUsers(client, {
    users: inMonth.map((p) => ({ id: p.id, startFrom: firsts.get(p.id)! })),
    from: month, to: end, today: input.today, timeZone: input.timeZone,
  })
  const entries: HonorEntry[] = inMonth.map((p) => {
    const stats = tierStats(days.get(p.id) ?? [])
    const { tier } = previewTier(stats, month, rules.config)
    return { userId: p.id, fullName: p.fullName, unit: unitOf(p), tier, hidden: p.honorHidden, onTimeDays: stats.onTimeDays, requiredDays: stats.requiredDays }
  })
  return { month, diamondRate: rules.config.tiers.DIAMOND.minRate, ...buildHonorList(entries, input.meId) }
}

/** Tháng đã chốt gần nhất (snapshot FR-018); null khi chưa chốt tháng nào (trước 01/12/2026). */
async function closedSection(client: Client, meId: string | null): Promise<HonorSection | null> {
  const last = await client.monthClosing.findFirst({ orderBy: { month: "desc" }, select: { month: true } })
  if (!last) return null
  const [rows, rules] = await Promise.all([
    client.monthlyTier.findMany({
      where: { month: last.month },
      select: { tier: true, onTimeDays: true, requiredDays: true, user: { select: PERSON } },
    }),
    ruleSetFor(client, monthEnd(toYmd(last.month))),
  ])
  const entries: HonorEntry[] = rows.map((r) => ({
    userId: r.user.id, fullName: r.user.fullName, unit: unitOf(r.user), tier: r.tier as TierValue, hidden: r.user.honorHidden,
    onTimeDays: r.onTimeDays, requiredDays: r.requiredDays,
  }))
  return { month: toYmd(last.month), diamondRate: rules.config.tiers.DIAMOND.minRate, ...buildHonorList(entries, meId) }
}

/** API-065 getHonorBoard — dữ liệu SCR-026. */
export async function getHonorBoard(client: Client, input: { today: string; timeZone: string; meId: string | null }): Promise<HonorBoard> {
  const [current, closed] = await Promise.all([currentSection(client, input), closedSection(client, input.meId)])
  return { current, closed }
}

/** API-066 setHonorHidden — người dùng tự ẩn / hiện tên mình (BR-037). Chỉ sửa chính mình (id từ phiên đăng nhập). */
export async function setHonorHidden(client: Client, userId: string, hidden: boolean) {
  await client.user.update({ where: { id: userId }, data: { honorHidden: hidden } })
  return { hidden }
}

/**
 * FR-051 — khung avatar vinh danh ở SCR-009: đang giữ 💎 tháng này (tạm tính) hoặc tháng đã chốt gần nhất là Kim cương.
 * Người tự ẩn tên vẫn thấy khung của mình (chỉ chính họ xem trang Tôi).
 */
export async function isHonored(client: Client, input: { userId: string; today: string; timeZone: string }) {
  const user = await client.user.findUnique({ where: { id: input.userId }, select: { attendanceExempt: true } })
  if (!user || user.attendanceExempt) return false
  const last = await client.monthClosing.findFirst({ orderBy: { month: "desc" }, select: { month: true } })
  if (last) {
    const closed = await client.monthlyTier.findUnique({ where: { userId_month: { userId: input.userId, month: last.month } }, select: { tier: true } })
    if (closed?.tier === "DIAMOND") return true
  }
  const month = monthStart(input.today)
  const [rules, firsts] = await Promise.all([ruleSetFor(client, monthEnd(input.today)), firstDaysOf(client, [input.userId])])
  const first = firsts.get(input.userId)
  if (!first || first > monthEnd(input.today)) return false
  const days = await computeDaysForUsers(client, {
    users: [{ id: input.userId, startFrom: first }], from: month, to: monthEnd(input.today), today: input.today, timeZone: input.timeZone,
  })
  return previewTier(tierStats(days.get(input.userId) ?? []), month, rules.config).tier === "DIAMOND"
}
