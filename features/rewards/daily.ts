import "server-only"
import { randomInt } from "node:crypto"
import { calendarEntry } from "@/features/attendance/calendar"
import { computeDays } from "@/features/attendance/days"
import type { DayResult, EventSourceKind } from "@/features/attendance/engine/compute-day"
import { isWorkday, monthStart } from "@/features/attendance/engine/workday"
import type { db } from "@/lib/db"
import type { Tx } from "@/lib/transaction"
import { capAmount, drawBox, overtimeDelta } from "./engine/points"
import type { BoxTierValue } from "./engine/rules"
import { award, dayTotal, monthEarned } from "./ledger"
import { ruleSetFor } from "./rules"
import { payMilestones } from "./streak"
import { boxPaused } from "@/features/solace/budget"

/**
 * MOD-04 trong transaction chấm của API-016 (đã `lockUser`): FR-014 hộp điểm + điểm treo, FR-015 dư công, FR-016 mốc chuỗi.
 * SYSTEM_DESIGN §4.8 "Chấm vào", "Chấm ra". Không gọi dịch vụ bên ngoài ở đây.
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)

/** Tháng "YYYY-MM-01" → [đầu tháng, đầu tháng sau) cho cột date. */
const monthRange = (ymd: string) => {
  const from = monthStart(ymd)
  const [y, m] = from.split("-").map(Number)
  return { gte: toDate(from), lt: new Date(Date.UTC(y!, m!, 1)) }
}

/** Chấm hợp lệ để nhận điểm: tự chấm, hoặc HR chấm hộ người "không có máy phù hợp" (BR-023, A.11). */
const selfSource = (source: EventSourceKind, noSuitableDevice: boolean) =>
  source === "PASSKEY" || source === "DEVICE_EXCEPTION" || (source === "PROXY" && noSuitableDevice)

export type BoxSkip = "NOT_WORKDAY" | "SOURCE" | "SELFIE_MISSING"

/**
 * BR-010 — điều kiện quay hộp (hàm thuần): ngày làm việc, lần chấm vào đầu tiên, tự chấm, không thiếu selfie.
 * PO đổi 13/11/2026: **mọi giờ chấm vào đều có hộp** (bỏ điều kiện ≤ 09:00) — đúng giờ thưởng qua chuỗi / hạng.
 * (Ngày nửa phép — M9-01, ngân sách tạm dừng — M10-03 — thêm điều kiện khi có dữ liệu.)
 */
export function boxSkipReason(input: {
  workday: boolean
  source: EventSourceKind
  noSuitableDevice: boolean
  selfieMissing: boolean
}): BoxSkip | null {
  if (!input.workday) return "NOT_WORKDAY"
  if (!selfSource(input.source, input.noSuitableDevice)) return "SOURCE"
  if (input.selfieMissing) return "SELFIE_MISSING"
  return null
}

/**
 * FR-014 — mở hộp khi chấm vào (API-016 IN). Số ngẫu nhiên ở server (`crypto.randomInt`); Jackpot: ≤ 1/người/tháng,
 * ≤ 5/công ty/tháng đếm dưới khoá advisory theo tháng; trần điểm hộp tháng cắt phần vượt (AC-044). Hộp ở trạng thái Treo.
 */
export async function openBox(
  tx: Tx,
  input: { userId: string; date: string; inAt: Date; source: EventSourceKind; selfieMissing?: boolean; timeZone: string },
  rand: (n: number) => number = (n) => randomInt(n),
) {
  const existing = await tx.rewardBox.findUnique({ where: { userId_workDate: { userId: input.userId, workDate: toDate(input.date) } } })
  if (existing) return existing
  const [calendar, user] = await Promise.all([
    calendarEntry(tx, input.date),
    tx.user.findUnique({ where: { id: input.userId }, select: { noSuitableDevice: true } }),
  ])
  const skip = boxSkipReason({
    workday: isWorkday(input.date, calendar), source: input.source,
    noSuitableDevice: !!user?.noSuitableDevice, selfieMissing: !!input.selfieMissing,
  })
  if (skip) return null
  // BR-030 — tháng đã vượt ngân sách và Admin chọn "tạm dừng hộp điểm": không quay hộp (chấm công vẫn ghi bình thường)
  if (await boxPaused(tx, input.date)) return null

  const rules = await ruleSetFor(tx, input.date)
  const month = monthRange(input.date)
  const userJackpots = await tx.rewardBox.count({
    where: { userId: input.userId, tier: "JACKPOT", status: { not: "CANCELLED" }, workDate: month },
  })
  let draw = drawBox(rules.config, { jackpotAllowed: userJackpots < rules.config.jackpot.perUser }, rand)
  if (draw.tier === "JACKPOT") {
    // Đếm Jackpot toàn công ty dưới khoá advisory theo tháng (ADR-008) — hai người trúng cùng lúc không vượt 5
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`jackpot:${input.date.slice(0, 7)}`}))`
    const companyJackpots = await tx.rewardBox.count({ where: { tier: "JACKPOT", status: { not: "CANCELLED" }, workDate: month } })
    if (companyJackpots >= rules.config.jackpot.perCompany) draw = drawBox(rules.config, { jackpotAllowed: false }, rand)
  }

  const used = await tx.rewardBox.aggregate({
    where: { userId: input.userId, status: { not: "CANCELLED" }, workDate: month },
    _sum: { points: true },
  })
  const { amount } = capAmount(draw.points, used._sum.points ?? 0, rules.config.monthlyBoxCap)
  // PO đổi 13/11/2026 (BR-011): hộp là quà của lần chấm vào → cộng vào ví ngay, không treo chờ đủ công
  const box = await tx.rewardBox.create({
    data: {
      userId: input.userId, workDate: toDate(input.date), ruleSetId: rules.id, tier: draw.tier, pointsDrawn: draw.points, points: amount,
      status: "CREDITED",
    },
  })
  if (amount > 0) {
    await award(tx, { userId: input.userId, source: "BOX", amount, workDate: input.date, rewardBoxId: box.id, totalCap: rules.config.totalMonthlyCap })
  }
  return box
}

/** BR-012 — dư công chỉ cho ngày làm việc, chấm vào/ra hợp lệ (không bù công, sự cố; chấm hộ chỉ người không có máy). */
function overtimeEligible(day: DayResult, noSuitableDevice: boolean) {
  if (!day.workday || day.workMinutes === null) return false
  if (!["ON_TIME", "FULL", "LATE", "HALF", "SHORT"].includes(day.status)) return false
  if (day.suffixes.includes("BC") || day.suffixes.includes("SC")) return false
  return !day.suffixes.includes("CH") || noSuitableDevice
}

/**
 * Sau mỗi lần chấm ra (và sau duyệt đơn — M7): cập nhật hộp treo (BR-011), dư công bằng giao dịch chênh lệch (BR-012),
 * mốc chuỗi còn thiếu (BR-014). Gọi trong transaction đã `lockUser(userId)`.
 */
export async function settleDay(tx: Tx, input: { userId: string; date: string; today: string; timeZone: string }) {
  const [day] = await computeDays(tx, { userId: input.userId, from: input.date, to: input.date, today: input.today, timeZone: input.timeZone })
  const rules = await ruleSetFor(tx, input.date)
  const user = await tx.user.findUnique({ where: { id: input.userId }, select: { noSuitableDevice: true } })

  // BR-011 (PO đổi 13/11/2026): điểm hộp cộng ngay lúc chấm vào — không còn treo / bay mất. Hộp cũ còn "Treo" (mở trước
  // khi đổi quy tắc) thì cộng nốt ở lần chốt này, một lần (unique reward_box_id).
  const box = await tx.rewardBox.findUnique({ where: { userId_workDate: { userId: input.userId, workDate: toDate(input.date) } } })
  if (box && box.status !== "CREDITED") {
    await tx.rewardBox.update({ where: { id: box.id }, data: { status: "CREDITED" } })
    const credited = await tx.pointTransaction.count({ where: { rewardBoxId: box.id } })
    if (!credited && box.points > 0) {
      await award(tx, { userId: input.userId, source: "BOX", amount: box.points, workDate: input.date, rewardBoxId: box.id, totalCap: rules.config.totalMonthlyCap })
    }
  }

  // BR-012 — dư công: mục tiêu ngày = min(bậc, trần ngày, trần tháng còn lại); ghi phần chênh lệch với đã ghi
  if (day && overtimeEligible(day, !!user?.noSuitableDevice)) {
    const [alreadyDay, monthAll] = await Promise.all([
      dayTotal(tx, input.userId, "OVERTIME", input.date),
      monthEarned(tx, input.userId, input.date, "OVERTIME"),
    ])
    const ot = overtimeDelta({ workMinutes: day.workMinutes!, monthOther: monthAll - alreadyDay, alreadyDay, config: rules.config })
    if (ot.delta > 0) {
      await award(tx, { userId: input.userId, source: "OVERTIME", amount: ot.delta, workDate: input.date, totalCap: rules.config.totalMonthlyCap })
    }
  }

  // BR-014 — mốc chuỗi
  await payMilestones(tx, { userId: input.userId, today: input.today, timeZone: input.timeZone })
}

export type BoxSummary = {
  tier: BoxTierValue
  points: number
  pointsDrawn: number
  status: "PENDING" | "CREDITED" | "CANCELLED"
  /** Bị cắt bởi trần điểm hộp tháng (AC-044) */
  monthCapped: boolean
  /** Bị cắt bởi trần tổng tháng khi cộng (AC-072) */
  totalCapped: boolean
  /** Điểm thực vào ví (khi Đã cộng) */
  credited: number
}

/** Điểm của một ngày công cho biên nhận (SCR-003) và trang chủ: hộp, dư công, mốc chuỗi đạt trong ngày. */
export async function dayRewards(client: Client, userId: string, date: string) {
  const [box, txs] = await Promise.all([
    client.rewardBox.findUnique({ where: { userId_workDate: { userId, workDate: toDate(date) } }, include: { transaction: true } }),
    client.pointTransaction.findMany({
      where: { userId, workDate: toDate(date), source: { in: ["OVERTIME", "STREAK"] } },
      orderBy: { createdAt: "asc" },
      select: { source: true, amount: true, streakLevel: true, reason: true },
    }),
  ])
  const overtime = txs.filter((t) => t.source === "OVERTIME")
  return {
    box: box
      ? ({
          tier: box.tier, points: box.points, pointsDrawn: box.pointsDrawn, status: box.status,
          monthCapped: box.points < box.pointsDrawn, totalCapped: !!box.transaction?.reason,
          credited: box.transaction?.amount ?? 0,
        } satisfies BoxSummary)
      : null,
    overtime: overtime.length ? { points: overtime.reduce((s, t) => s + t.amount, 0), capped: overtime.some((t) => !!t.reason) } : null,
    milestones: txs
      .filter((t) => t.source === "STREAK")
      .map((t) => ({ level: t.streakLevel!, amount: t.amount, capped: !!t.reason })),
  }
}

export type DayRewards = Awaited<ReturnType<typeof dayRewards>>
