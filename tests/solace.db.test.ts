/**
 * Test có database — Epic M10 đổi quà Solace: phiếu giữ điểm → quầy xác nhận trừ điểm (AC-115), hết hạn trả điểm (AC-116),
 * ≤ 2 món/ngày (AC-117), chưa đủ điểm (AC-118), xác nhận 2 lần (AC-119), quầy không tự xác nhận (BR-001), huỷ phiếu,
 * ngân sách vượt + "tạm dừng hộp" (BR-030). Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("M10 đổi quà Solace (database)", async () => {
  const { db } = await import("@/lib/db")
  const { localDate } = await import("@/lib/time")
  const red = await import("@/features/solace/redemptions")
  const catalog = await import("@/features/solace/catalog")
  const budget = await import("@/features/solace/budget")
  const daily = await import("@/features/rewards/daily")
  const today = localDate(new Date(), TZ)

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: `${name} ${t}` } })
  }
  const give = (tx: Tx, userId: string, amount: number, hr: string) =>
    tx.pointTransaction.create({ data: { userId, amount, source: "ADJUSTMENT", reason: "vitest", createdById: hr } })
  const item = (tx: Tx, name: string, priceVnd: number, extra: { availability?: "AVAILABLE" | "OUT_OF_STOCK"; isAddon?: boolean } = {}) =>
    tx.solaceItem.create({ data: { name: `${name} ${randomUUID().slice(0, 6)}`, priceVnd, ...extra } })
  const key = () => ({ idempotencyKey: randomUUID() })

  async function setup(tx: Tx, points: number) {
    const hr = await newUser(tx, "HR")
    const staff = await newUser(tx, "Quầy")
    const c = await newUser(tx, "C")
    if (points) await give(tx, c.id, points, hr.id)
    return { hr, staff, c }
  }

  it("seed Phụ lục B: Bánh bao 1 trứng cút 17.000 đ = 170 điểm; Tẩy đá là phụ thu; Boss coffee lon tạm hết (AC-114)", () =>
    inRollback(async (tx) => {
      const items = await catalog.listItems(tx, today)
      expect(items.find((i) => i.name === "Bánh bao 1 trứng cút")).toMatchObject({ priceVnd: 17_000, points: 170, redeemable: true })
      expect(items.find((i) => i.name === "Tẩy đá size M")).toMatchObject({ isAddon: true, redeemable: false })
      expect(items.find((i) => i.name === "Boss coffee lon")).toMatchObject({ availability: "OUT_OF_STOCK", redeemable: false })
    }))

  it("AC-115 số dư 300, đổi món 300: tạo phiếu → khả dụng 0 (giữ 300); quầy xác nhận → trừ 300, Đã giao; AC-119 quét lại → \"Phiếu đã dùng\"", () =>
    inRollback(async (tx) => {
      const { staff, c } = await setup(tx, 300)
      const it = await item(tx, "Bánh giò & cà phê sữa", 30_000)
      const v = await red.createRedemption(tx, c, { itemId: it.id, ...key() }, today)
      expect(v).toMatchObject({ status: "HELD", points: 300 })
      expect(v.shortCode).toMatch(/^\d{6}$/)
      expect(v.qrSvg).toContain("<svg")
      expect(await red.pointsOf(tx, c.id)).toEqual({ balance: 300, held: 300, available: 0 })

      const seen = await red.lookupRedemption(tx, v.shortCode)
      expect(seen).toMatchObject({ status: "HELD", person: c.fullName, points: 300 })
      const done = await red.confirmRedemption(tx, staff, seen.id)
      expect(done).toMatchObject({ status: "DELIVERED", confirmedBy: staff.fullName })
      expect(await red.pointsOf(tx, c.id)).toEqual({ balance: 0, held: 0, available: 0 })
      expect(await tx.pointTransaction.findFirstOrThrow({ where: { redemptionId: seen.id } })).toMatchObject({ amount: -300, source: "REDEMPTION" })

      await expect(red.confirmRedemption(tx, staff, seen.id)).rejects.toMatchObject({ code: "VOUCHER_USED", message: "Phiếu đã dùng" })
      expect(await tx.pointTransaction.count({ where: { redemptionId: seen.id } })).toBe(1)
      expect(await tx.auditLog.count({ where: { action: "redemption.confirm", targetId: seen.id } })).toBe(1)
    }))

  it("AC-116 quá 15 phút không xác nhận → Hết hạn, điểm trở lại khả dụng; quầy bấm Đã giao → VOUCHER_EXPIRED", () =>
    inRollback(async (tx) => {
      const { staff, c } = await setup(tx, 300)
      const it = await item(tx, "Món 300", 30_000)
      const v = await red.createRedemption(tx, c, { itemId: it.id, ...key() }, today)
      await tx.$executeRaw`UPDATE redemptions SET created_at = now() - interval '20 minutes', expires_at = now() - interval '5 minutes' WHERE id = ${v.id}::uuid`
      expect(await red.pointsOf(tx, c.id)).toMatchObject({ held: 0, available: 300 })
      await expect(red.confirmRedemption(tx, staff, v.id)).rejects.toMatchObject({ code: "VOUCHER_EXPIRED" })
      await red.expireStale(tx, c.id)
      expect(await tx.redemption.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ status: "EXPIRED" })
      expect(await tx.pointTransaction.count({ where: { userId: c.id, source: "REDEMPTION" } })).toBe(0)
    }))

  it("AC-117 đã đổi 2 món hôm nay → món thứ 3 bị chặn; AC-118 số dư 150 đổi món 200 → \"Chưa đủ điểm\"; Tạm hết → chặn; bấm lặp trả cùng phiếu", () =>
    inRollback(async (tx) => {
      const { staff, c } = await setup(tx, 1000)
      const cheap = await item(tx, "Trà đá", 5_000)
      const k = key()
      const a = await red.createRedemption(tx, c, { itemId: cheap.id, ...k }, today)
      expect((await red.createRedemption(tx, c, { itemId: cheap.id, ...k }, today)).id).toBe(a.id) // idempotency
      await red.confirmRedemption(tx, staff, a.id)
      await red.createRedemption(tx, c, { itemId: cheap.id, ...key() }, today)
      await expect(red.createRedemption(tx, c, { itemId: cheap.id, ...key() }, today)).rejects.toMatchObject({
        code: "DAILY_REDEMPTION_LIMIT", message: "Tối đa 2 món mỗi ngày",
      })

      const { c: poor, hr } = await setup(tx, 0)
      await give(tx, poor.id, 150, hr.id)
      const big = await item(tx, "Cà phê sữa", 20_000)
      await expect(red.createRedemption(tx, poor, { itemId: big.id, ...key() }, today)).rejects.toMatchObject({ code: "INSUFFICIENT_POINTS", message: "Chưa đủ điểm" })
      const out = await item(tx, "Hết hàng", 10_000, { availability: "OUT_OF_STOCK" })
      await expect(red.createRedemption(tx, poor, { itemId: out.id, ...key() }, today)).rejects.toMatchObject({ code: "ITEM_UNAVAILABLE" })
    }))

  it("BR-001 quầy không tự xác nhận phiếu của mình; huỷ phiếu → trả điểm, không tính vào hạn mức", () =>
    inRollback(async (tx) => {
      const { hr, staff } = await setup(tx, 0)
      await give(tx, staff.id, 500, hr.id)
      const it = await item(tx, "Món 200", 20_000)
      const v = await red.createRedemption(tx, staff, { itemId: it.id, ...key() }, today)
      await expect(red.confirmRedemption(tx, staff, v.id)).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await red.cancelRedemption(tx, staff, v.id)
      expect(await red.pointsOf(tx, staff.id)).toMatchObject({ held: 0, available: 500 })
      await expect(red.cancelRedemption(tx, staff, v.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
      await red.createRedemption(tx, staff, { itemId: it.id, ...key() }, today)
      await red.createRedemption(tx, staff, { itemId: it.id, ...key() }, today) // huỷ không chiếm lượt
    }))

  it("BR-030 ngân sách 10.000 đ, đã đổi 300 điểm (30.000 đ) → vượt; PAUSE_BOX → không mở hộp; WARN → vẫn mở", () =>
    inRollback(async (tx) => {
      const { staff, c, hr } = await setup(tx, 300)
      const it = await item(tx, "Món 300", 30_000)
      const v = await red.createRedemption(tx, c, { itemId: it.id, ...key() }, today)
      await red.confirmRedemption(tx, staff, v.id)
      const month = `${today.slice(0, 7)}-01`
      await budget.upsertMonthlyBudget(tx, hr, { month, budgetVnd: 10_000, onExceed: "PAUSE_BOX" })
      const r = await budget.costReport(tx, month, today)
      expect(r.costVnd).toBeGreaterThanOrEqual(30_000)
      expect(r.level).toBe("EXCEEDED")
      expect(r.topItems.find((t) => t.itemName === it.name)).toMatchObject({ count: 1, points: 300 })
      expect(await budget.boxPaused(tx, today)).toBe(true)

      // Ngày làm việc trong tháng (khai làm bù nếu hôm nay là Chủ nhật) → hộp không mở
      const d = await newUser(tx, "D")
      await tx.calendarDay.deleteMany({ where: { date: new Date(`${today}T00:00:00Z`) } })
      if (new Date(`${today}T00:00:00Z`).getUTCDay() === 0) await tx.calendarDay.create({ data: { date: new Date(`${today}T00:00:00Z`), kind: "MAKEUP_WORKDAY", name: "vitest" } })
      const inAt = new Date()
      expect(await daily.openBox(tx, { userId: d.id, date: today, inAt, source: "DEVICE_EXCEPTION", timeZone: TZ })).toBeNull()

      await budget.upsertMonthlyBudget(tx, hr, { month, budgetVnd: 10_000, onExceed: "WARN" })
      expect(await budget.boxPaused(tx, today)).toBe(false)
      expect(await daily.openBox(tx, { userId: d.id, date: today, inAt, source: "DEVICE_EXCEPTION", timeZone: TZ })).not.toBeNull()
    }))
})
