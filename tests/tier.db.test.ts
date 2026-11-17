/**
 * Test có database — Epic M5: FR-017 hạng tạm tính, FR-018 chốt tháng (BR-015, UC-006). Mỗi test chạy trong transaction
 * rồi rollback. Lần chấm chèn thẳng với giờ cố định trong tháng 11/2026; "hôm nay" truyền vào để không phụ thuộc giờ chạy.
 * Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const NOV = "2026-11-01"

/** Ngày làm việc tháng 11/2026 từ `from` (BR-009 sửa 14/11, M12-01: bỏ Chủ nhật, Thứ 7 trước 14/11 và lễ 24/11 trong seed lịch). */
function workdays(from: string, to = "2026-11-30"): string[] {
  const out: string[] = []
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const ymd = d.toISOString().slice(0, 10)
    if (d.getUTCDay() !== 0 && !(d.getUTCDay() === 6 && ymd < "2026-11-14") && ymd !== "2026-11-24") out.push(ymd)
  }
  return out
}

describe.skipIf(!hasDb)("Epic M5 — hạng chuyên cần (database)", async () => {
  const { db } = await import("@/lib/db")
  const { Prisma } = await import("@/lib/generated/prisma/client")
  const tier = await import("@/features/rewards/tier")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        // Database dev dùng chung: Admin có thể thêm ngày làm bù / nghỉ thử trong tháng 11 → chỉ giữ lịch seed (lễ 24/11)
        // trong transaction này (rollback sau test) để số ngày phải đi làm đúng như kịch bản
        await tx.$executeRaw`DELETE FROM calendar_days WHERE date BETWEEN '2026-11-01' AND '2026-11-30' AND date <> '2026-11-24'`
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string, firstSeenOn: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({
      data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, firstSeenOn: new Date(`${firstSeenOn}T00:00:00Z`) },
    })
  }
  type Day = { date: string; in: string; out: string; outSource?: "DEVICE_EXCEPTION" | "CORRECTION" }
  /** Chèn mọi lần chấm của một người trong một câu lệnh (nguồn mặc định: ngoại lệ thiết bị — tự chấm hợp lệ). */
  const chamCong = (tx: Tx, userId: string, days: Day[]) =>
    tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES ${Prisma.join(
      days.flatMap((d) => [
        Prisma.sql`(gen_random_uuid(), ${userId}::uuid, 'IN', ${new Date(`${d.date}T${d.in}:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid)`,
        Prisma.sql`(gen_random_uuid(), ${userId}::uuid, 'OUT', ${new Date(`${d.date}T${d.out}:00+07:00`)}, ${d.outSource ?? "DEVICE_EXCEPTION"}::event_source, ${userId}::uuid)`,
      ]),
    )}`
  const onTime = (dates: string[]): Day[] => dates.map((date) => ({ date, in: "08:30", out: "17:30" }))

  // ===== FR-017 =====

  it("AC-061 đến nay 11/11 ngày Đúng giờ → \"💎 Kim cương (tạm tính)\"; tháng 11 dự kiến 23 ngày phải đi làm (T2–T7 từ 14/11)", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C", "2026-11-02")
      await chamCong(tx, c.id, onTime(workdays("2026-11-02", "2026-11-14")))
      const v = await tier.tierView(tx, { userId: c.id, today: "2026-11-16", timeZone: TZ })
      expect(v.preview).toMatchObject({ tier: "DIAMOND", projectedDays: 23, stats: { requiredDays: 11, onTimeDays: 11, remainingDays: 12 } })
      expect(v.lastMonth).toBeNull()
    }))

  it("AC-062 (v2) 9/11 ngày Đúng giờ (82%) → \"🥇 Vàng (tạm tính)\" và còn 12 ngày Đúng giờ để đạt 💎 (21/23 ≥ 90%); 10/11 → 💎", () =>
    inRollback(async (tx) => {
      // Tạm tính dùng quy tắc hiệu lực ngày cuối tháng (như khi chốt) — 30/11 là v2
      const c = await newUser(tx, "C", "2026-11-02")
      const days = workdays("2026-11-02", "2026-11-14")
      const late = (date: string) => ({ date, in: "09:10", out: "18:30" })
      await chamCong(tx, c.id, [...onTime(days.slice(0, 9)), late(days[9]!), late(days[10]!)])
      const v = await tier.tierView(tx, { userId: c.id, today: "2026-11-16", timeZone: TZ })
      expect(v.preview).toMatchObject({ tier: "GOLD", next: { tier: "DIAMOND", need: 12 } })
      expect(v.noAbsence).toBe(false)
      const b = await newUser(tx, "B", "2026-11-02")
      await chamCong(tx, b.id, [...onTime(days.slice(0, 10)), late(days[10]!)])
      expect((await tier.tierView(tx, { userId: b.id, today: "2026-11-16", timeZone: TZ })).preview.tier).toBe("DIAMOND")
    }))

  it("BR-015 ngày bắt đầu = ngày chấm đầu tiên: đăng nhập 13/11 (chờ duyệt thiết bị, chưa chấm) không bị tính vắng", () =>
    inRollback(async (tx) => {
      // Chưa chấm lần nào: chưa có hạng, mục tiêu Kim cương (v2 ≥ 90%: 11 trong 12 ngày làm việc còn lại từ hôm nay 16/11)
      const h = await newUser(tx, "H mới", "2026-11-13")
      expect((await tier.tierView(tx, { userId: h.id, today: "2026-11-16", timeZone: TZ })).preview).toMatchObject({
        tier: "NONE", projectedDays: 12, stats: { requiredDays: 0, absences: 0 }, next: { tier: "DIAMOND", need: 11 },
      })
      // Chấm từ 16/11 tới hết tháng, đúng giờ cả 12 ngày → chốt Kim cương (13/11 không phải "vắng")
      await chamCong(tx, h.id, onTime(workdays("2026-11-16")))
      const r = await tier.closeMonthIn(tx, { month: NOV, today: "2026-12-01", timeZone: TZ })
      expect(r.users.find((u) => u.userId === h.id)).toMatchObject({
        decision: { tier: "DIAMOND", points: 200 }, stats: { requiredDays: 12, onTimeDays: 12, absences: 0 },
      })
      // Người chưa từng chấm không có hạng tháng (không có dòng monthly_tiers)
      const never = await newUser(tx, "Chưa chấm", "2026-11-13")
      expect(await tx.monthlyTier.count({ where: { userId: never.id } })).toBe(0)
    }))

  // ===== FR-018 =====

  it("AC-063 → AC-066 chốt tháng 11 một lần (quy tắc v2): Kim cương +200 (9/9), không xét (7 ngày), Vàng +120 (19/23 + 1 bù công)", () =>
    inRollback(async (tx) => {
      const d = await newUser(tx, "D 9 ngày", "2026-11-19")
      const e = await newUser(tx, "E 7 ngày", "2026-11-21")
      const g = await newUser(tx, "G Vàng", "2026-11-02")
      await chamCong(tx, d.id, onTime(workdays("2026-11-19")))
      await chamCong(tx, e.id, onTime(workdays("2026-11-21")))
      const gDays = workdays("2026-11-02")
      expect(gDays).toHaveLength(23)
      // 19 Đúng giờ (82,6%) + 1 bù công + 3 đi muộn → Vàng
      await chamCong(tx, g.id, [
        { date: gDays[0]!, in: "08:30", out: "17:30", outSource: "CORRECTION" },
        ...gDays.slice(1, 4).map((date) => ({ date, in: "09:10", out: "18:30" })),
        ...onTime(gDays.slice(4)),
      ])

      const r = await tier.closeMonthIn(tx, { month: NOV, today: "2026-12-01", timeZone: TZ })
      expect(r.status).toBe("CLOSED")
      const byUser = new Map(r.users.map((u) => [u.userId, u]))
      expect(byUser.get(d.id)).toMatchObject({ decision: { tier: "DIAMOND", points: 200 }, stats: { requiredDays: 9, onTimeDays: 9 }, awarded: 200 })
      expect(byUser.get(e.id)).toMatchObject({ decision: { tier: "NONE", points: 0, reason: "NOT_ENOUGH_DAYS" }, stats: { requiredDays: 7 }, awarded: 0 })
      expect(byUser.get(g.id)).toMatchObject({ decision: { tier: "GOLD", points: 120 }, stats: { requiredDays: 23, onTimeDays: 19, corrections: 1 }, awarded: 120 })

      const tiers = await tx.monthlyTier.findMany({ where: { userId: { in: [d.id, e.id, g.id] } }, orderBy: { requiredDays: "asc" } })
      expect(tiers.map((t) => [t.tier, t.onTimeDays, t.requiredDays])).toEqual([["NONE", 7, 7], ["DIAMOND", 9, 9], ["GOLD", 19, 23]])
      const txs = await tx.pointTransaction.findMany({ where: { userId: { in: [d.id, e.id, g.id] }, source: "TIER" } })
      expect(txs.map((t) => t.amount).sort()).toEqual([120, 200])
      expect(txs.every((t) => t.periodMonth?.toISOString().slice(0, 10) === NOV)).toBe(true)

      // Mở app lại (yêu cầu sau) → không chốt lại, không cộng thêm (AC-063)
      expect((await tier.closeMonthIn(tx, { month: NOV, today: "2026-12-02", timeZone: TZ })).status).toBe("ALREADY")
      expect(await tx.pointTransaction.count({ where: { userId: { in: [d.id, e.id, g.id] }, source: "TIER" } })).toBe(2)

      // SCR-006 tháng 12: hạng đã chốt tháng 11
      const v = await tier.tierView(tx, { userId: d.id, today: "2026-12-02", timeZone: TZ })
      expect(v.lastMonth).toEqual({ month: NOV, tier: "DIAMOND", onTimeDays: 9, requiredDays: 9, points: 200 })

      // A-51 snapshot: không sửa được hạng đã chốt (trigger chỉ thêm)
      await tx.$executeRawUnsafe("SAVEPOINT vitest_sp")
      await expect(tx.monthlyTier.update({ where: { userId_month: { userId: d.id, month: new Date(`${NOV}T00:00:00Z`) } }, data: { tier: "NONE" } })).rejects.toThrow()
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT vitest_sp")
    }))

  it("FR-018 không chốt tháng chưa kết thúc", () =>
    inRollback(async (tx) => {
      await expect(tier.closeMonthIn(tx, { month: NOV, today: "2026-11-30", timeZone: TZ })).rejects.toThrow(/chưa kết thúc/)
    }))
})
