/**
 * Test có database — FR-051 Vinh danh tháng (SCR-026, API-065, API-066; BR-037). Mỗi test chạy trong transaction rồi rollback;
 * database dev dùng chung nên chỉ kiểm người do test tạo. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

function workdays(from: string, to = "2026-11-30"): string[] {
  const out: string[] = []
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const ymd = d.toISOString().slice(0, 10)
    if (d.getUTCDay() !== 0 && !(d.getUTCDay() === 6 && ymd < "2026-11-14") && ymd !== "2026-11-24") out.push(ymd)
  }
  return out
}

describe.skipIf(!hasDb)("FR-051 vinh danh tháng (database)", async () => {
  const { db } = await import("@/lib/db")
  const { Prisma } = await import("@/lib/generated/prisma/client")
  const honors = await import("@/features/rewards/honors")
  const tier = await import("@/features/rewards/tier")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await tx.$executeRaw`DELETE FROM calendar_days WHERE date BETWEEN '2026-11-01' AND '2026-11-30' AND date <> '2026-11-24'`
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name } })
  }
  /** Mỗi ngày vào `inAt`, ra 17:30 (nguồn ngoại lệ thiết bị — tự chấm hợp lệ). */
  const chamCong = (tx: Tx, userId: string, dates: string[], inAt = "08:30") =>
    tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES ${Prisma.join(
      dates.flatMap((d) => [
        Prisma.sql`(gen_random_uuid(), ${userId}::uuid, 'IN', ${new Date(`${d}T${inAt}:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid)`,
        Prisma.sql`(gen_random_uuid(), ${userId}::uuid, 'OUT', ${new Date(`${d}T17:30:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid)`,
      ]),
    )}`

  it("AC-135, AC-137 tháng này (tạm tính, quy tắc v2 ≥ 90%): người đang 100% có tên; người đi muộn 3/11 ngày (73%) không có; người ẩn tên chỉ được đếm", () =>
    inRollback(async (tx) => {
      const days = workdays("2026-11-02", "2026-11-14")
      const a = await newUser(tx, "Vitest Kim Cương")
      const b = await newUser(tx, "Vitest Đi Muộn")
      const c = await newUser(tx, "Vitest Ẩn Tên")
      await chamCong(tx, a.id, days)
      await chamCong(tx, b.id, days.slice(3))
      await chamCong(tx, b.id, days.slice(0, 3), "09:10")
      await chamCong(tx, c.id, days)
      await honors.setHonorHidden(tx, c.id, true)

      const board = await honors.getHonorBoard(tx, { today: "2026-11-16", timeZone: TZ, meId: c.id })
      const ids = board.current.honorees.map((h) => h.userId)
      expect(board.current.month).toBe("2026-11-01")
      expect(ids).toContain(a.id)
      expect(ids).not.toContain(b.id)
      expect(ids).not.toContain(c.id)
      expect(board.current.hiddenCount).toBeGreaterThanOrEqual(1)
      expect(board.current.me).toEqual({ diamond: true, hidden: true })
      // Không có số liệu từng người trong dữ liệu gửi xuống trang
      expect(Object.keys(board.current.honorees[0]!).sort()).toEqual(["initials", "isMe", "name", "unit", "userId"])

      // Hiện lại tên → có trong danh sách
      await honors.setHonorHidden(tx, c.id, false)
      const again = await honors.getHonorBoard(tx, { today: "2026-11-16", timeZone: TZ, meId: c.id })
      expect(again.current.honorees.find((h) => h.userId === c.id)).toMatchObject({ isMe: true })
    }))

  it("AC-138 tháng đã chốt: lấy snapshot monthly_tiers — chỉ người chốt Kim cương", () =>
    inRollback(async (tx) => {
      const all = workdays("2026-11-02")
      const d = await newUser(tx, "Vitest Chốt Kim Cương")
      const g = await newUser(tx, "Vitest Chốt Vàng")
      await chamCong(tx, d.id, all)
      // 20/23 = 87% → Vàng theo quy tắc v2 (Kim cương cần ≥ 90%)
      await chamCong(tx, g.id, all.slice(3))
      await chamCong(tx, g.id, all.slice(0, 3), "09:10")
      expect((await tier.closeMonthIn(tx, { month: "2026-11-01", today: "2026-12-01", timeZone: TZ })).status).toBe("CLOSED")

      const board = await honors.getHonorBoard(tx, { today: "2026-12-01", timeZone: TZ, meId: null })
      expect(board.closed?.month).toBe("2026-11-01")
      const ids = board.closed!.honorees.map((h) => h.userId)
      expect(ids).toContain(d.id)
      expect(ids).not.toContain(g.id)
      expect(board.current.month).toBe("2026-12-01")
    }))
})
