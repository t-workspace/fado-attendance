/**
 * Test có database — Epic M4 (MOD-04): FR-013 → FR-016, FR-019, FR-020. Mỗi test chạy trong transaction rồi rollback.
 * Lần chấm được chèn thẳng với giờ cố định (tuần 16/11 → 20/11/2026) để kiểm theo AC mà không phụ thuộc giờ chạy test.
 * Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"
import { softAssertion, softCredential } from "./helpers/soft-authenticator"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const rp = { rpID: "localhost", origin: "http://localhost:3000" }

describe.skipIf(!hasDb)("Epic M4 — điểm thưởng (database)", async () => {
  const { db } = await import("@/lib/db")
  const rules = await import("@/features/rewards/rules")
  const daily = await import("@/features/rewards/daily")
  const ledger = await import("@/features/rewards/ledger")
  const wallet = await import("@/features/rewards/wallet")
  const greetings = await import("@/features/rewards/greetings")
  const streak = await import("@/features/rewards/streak")
  const check = await import("@/features/attendance/check")
  const days = await import("@/features/attendance/days")
  const { DEFAULT_RULES, RULES_V1, RULES_V3 } = await import("@/features/rewards/engine/rules")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const D = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
  const newUser = (tx: Tx, name: string, firstSeenOn = "2026-11-16") => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, firstSeenOn: D(firstSeenOn) } })
  }
  /** Chèn lần chấm giờ VN (nguồn mặc định: ngoại lệ thiết bị — tự chấm hợp lệ). */
  // M12-04 (BR-006 sửa 14/11) — mỗi ngày một lần ra còn hiệu lực: lần ra mới thay lần cũ (như duyệt đơn bù công)
  const ev = async (tx: Tx, userId: string, kind: "IN" | "OUT", date: string, time: string, source = "DEVICE_EXCEPTION") => {
    if (kind === "OUT") {
      await tx.$executeRaw`UPDATE attendance_events SET voided_at = now(), voided_by_id = ${userId}::uuid
        WHERE user_id = ${userId}::uuid AND kind = 'OUT' AND voided_at IS NULL AND work_date = ${date}::date`
    }
    return tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id)
      VALUES (gen_random_uuid(), ${userId}::uuid, ${kind}::attendance_kind, ${new Date(`${date}T${time}:00+07:00`)}, ${source}::event_source, ${userId}::uuid)`
  }
  /** rand theo kịch bản: lần gọi với n = tổng trọng số trả `tierRoll`, lần sau (điểm trong khoảng) trả `pointRoll`. */
  const rigged = (tierRoll: number, pointRoll = 0) => (n: number) => (n >= 1000 ? Math.min(tierRoll, n - 1) : Math.min(pointRoll, n - 1))
  /** Vào lúc `inT`, mở hộp, ra lúc `outT`, chốt ngày (như API-016). */
  async function workDay(tx: Tx, userId: string, date: string, inT: string, outT: string | null, rand = rigged(7000, 1), source = "DEVICE_EXCEPTION") {
    await ev(tx, userId, "IN", date, inT, source)
    const box = await daily.openBox(tx, { userId, date, inAt: new Date(`${date}T${inT}:00+07:00`), source: source as never, timeZone: TZ }, rand)
    if (outT) {
      await ev(tx, userId, "OUT", date, outT, source)
      await daily.settleDay(tx, { userId, date, today: date, timeZone: TZ })
    }
    return box
  }
  const savepoint = async (tx: Tx, fn: () => Promise<unknown>, re: RegExp) => {
    await tx.$executeRawUnsafe("SAVEPOINT vitest_sp")
    await expect(fn()).rejects.toThrow(re)
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT vitest_sp")
  }

  // ===== FR-020 =====

  it("FR-020 seed quy tắc v1 = RULES_V1 (PROPOSAL Phụ lục A) từ 01/11/2026; v2 = DEFAULT_RULES (PO 17/11) từ 18/11/2026", async () => {
    const r = await rules.ruleSetFor(db, "2026-11-17")
    expect(r.config).toEqual(RULES_V1)
    expect((await rules.ruleSetFor(db, "2026-11-18")).config).toEqual(DEFAULT_RULES)
    // v3 (PO 18/11): hộp quà random +5 → +100 từ 19/11/2026
    expect((await rules.ruleSetFor(db, "2026-11-19")).config).toEqual(RULES_V3)
    expect(r.version).toBeGreaterThanOrEqual(1)
    await expect(rules.ruleSetFor(db, "2026-10-31")).rejects.toMatchObject({ code: "RULES_MISSING" })
  })

  it("AC-069 / AC-070 HR nạp cấu hình vượt giới hạn cứng → RULES_LIMIT_EXCEEDED, cấu hình cũ giữ nguyên", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const before = await tx.rewardRuleSet.count()
      const expected14 = { ...RULES_V3, boxTiers: [{ tier: "COMMON", min: 13, max: 15, weight: 10_000 }] }
      await expect(rules.saveRewardRuleSet(tx, admin, { config: expected14, effectiveFrom: "2026-11-21" }, "2026-11-20")).rejects.toMatchObject({
        code: "RULES_LIMIT_EXCEEDED", message: expect.stringContaining("kỳ vọng ≤ 12"),
      })
      const over40 = { ...RULES_V3, boxTiers: [{ ...RULES_V3.boxTiers[0]!, max: 45 }, ...RULES_V3.boxTiers.slice(1)] }
      await expect(rules.saveRewardRuleSet(tx, admin, { config: over40, effectiveFrom: "2026-11-21" }, "2026-11-20")).rejects.toMatchObject({
        code: "RULES_LIMIT_EXCEEDED", message: expect.stringContaining("một lần quay ≤ 40"),
      })
      // Dải điểm PO 18/11: hộp thấp nhất từ +5 (bảng v2 2–4 điểm không lưu mới được nữa)
      await expect(rules.saveRewardRuleSet(tx, admin, { config: DEFAULT_RULES, effectiveFrom: "2026-11-21" }, "2026-11-20")).rejects.toMatchObject({
        code: "RULES_LIMIT_EXCEEDED", message: expect.stringContaining("+5"),
      })
      await expect(rules.saveRewardRuleSet(tx, admin, { config: { boxTiers: [] }, effectiveFrom: "2026-11-21" }, "2026-11-20")).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      })
      expect(await tx.rewardRuleSet.count()).toBe(before)
      expect((await rules.ruleSetFor(tx, "2026-11-21")).config).toEqual(RULES_V3)
    }))

  it("AC-071 lưu cấu hình hợp lệ ngày 20/11 → 20/11 dùng bản cũ, 21/11 dùng bản mới; nhật ký ghi thay đổi; không sửa được bản cũ", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const old = await rules.ruleSetFor(tx, "2026-11-20")
      const next = { ...RULES_V3, monthlyBoxCap: 120 }
      await expect(rules.saveRewardRuleSet(tx, admin, { config: next, effectiveFrom: "2026-11-20" }, "2026-11-20")).rejects.toMatchObject({
        code: "VALIDATION_ERROR", message: "Quy tắc mới chỉ có hiệu lực từ ngày mai trở đi",
      })
      const saved = await rules.saveRewardRuleSet(tx, admin, { config: next, effectiveFrom: "2026-11-21" }, "2026-11-20")
      expect(saved.version).toBe(old.version + 1)
      expect((await rules.ruleSetFor(tx, "2026-11-20")).version).toBe(old.version)
      expect((await rules.ruleSetFor(tx, "2026-11-21")).config.monthlyBoxCap).toBe(120)
      const log = await tx.auditLog.findFirst({ where: { actorId: admin.id, action: "reward_rule_set.create" } })
      expect(log?.after).toMatchObject({ version: saved.version, effectiveFrom: "2026-11-21" })
      await expect(rules.saveRewardRuleSet(tx, admin, { config: next, effectiveFrom: "2026-11-21" }, "2026-11-20")).rejects.toMatchObject({ code: "CONFLICT" })
      await expect(tx.$executeRaw`UPDATE reward_rule_sets SET effective_from = '2026-11-22' WHERE version = ${saved.version}`).rejects.toThrow(/chỉ cho phép thêm/)
    }))

  // ===== BR-017 sổ cái =====

  it("BR-017 sổ cái chỉ thêm, CHECK của database: amount ≠ 0, điều chỉnh có lý do, điểm tự động không âm, mốc có mức", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      const ins = (amount: number, source: string, extra = "") =>
        tx.$executeRawUnsafe(
          `INSERT INTO point_transactions (id, user_id, amount, source, work_date${extra ? ", reason" : ""}) VALUES (gen_random_uuid(), '${c.id}', ${amount}, '${source}', '2026-11-16'${extra ? `, '${extra}'` : ""})`,
        )
      await savepoint(tx, () => ins(0, "OVERTIME"), /point_transactions_amount_check/)
      await savepoint(tx, () => ins(5, "ADJUSTMENT"), /point_transactions_adjustment_reason_check/)
      await savepoint(tx, () => ins(-5, "OVERTIME"), /point_transactions_sign_check/)
      await savepoint(tx, () => ins(50, "STREAK"), /point_transactions_streak_level_check/)
      await savepoint(tx, () => ins(6, "BOX"), /point_transactions_box_check/)
      await ins(-5, "ADJUSTMENT", "Trừ do chấm nhầm")
      await expect(tx.$executeRaw`DELETE FROM point_transactions WHERE user_id = ${c.id}::uuid`).rejects.toThrow(/chỉ cho phép thêm/)
    }))

  // ===== FR-014 hộp điểm + điểm treo =====

  it("AC-042 / BR-011 (PO đổi 13/11) vào 08:30 mở hộp Khá 6 → cộng vào ví ngay; ra thiếu giờ 16:30 vẫn giữ; chốt lại không cộng trùng", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      const box = await workDay(tx, c.id, "2026-11-16", "08:30", null, rigged(7000, 1)) // hộp Khá, 5 + 1 = 6
      expect(box).toMatchObject({ tier: "GOOD", pointsDrawn: 6, points: 6, status: "CREDITED" })
      expect(await ledger.balanceOf(tx, c.id)).toBe(6) // cộng ngay lúc chấm vào
      expect((await daily.dayRewards(tx, c.id, "2026-11-16")).box).toMatchObject({ status: "CREDITED", credited: 6 })

      // Ra thiếu giờ: không còn "bay mất" — hộp giữ nguyên
      await ev(tx, c.id, "OUT", "2026-11-16", "16:30")
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      const [d1] = await days.computeDays(tx, { userId: c.id, from: "2026-11-16", to: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      expect(d1).toMatchObject({ workMinutes: 420, missingMinutes: 60 })
      expect((await daily.dayRewards(tx, c.id, "2026-11-16")).box).toMatchObject({ status: "CREDITED", credited: 6 })

      // Ra lại + chốt lại nhiều lần không cộng trùng (unique reward_box_id)
      await ev(tx, c.id, "OUT", "2026-11-16", "17:30")
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      const txs = await tx.pointTransaction.findMany({ where: { userId: c.id } })
      expect(txs).toHaveLength(1)
      expect(txs[0]).toMatchObject({ source: "BOX", amount: 6, workDate: D("2026-11-16") })
    }))

  it("BR-011 hộp cũ còn \"Treo\" (mở trước khi đổi quy tắc) → lần chốt kế tiếp cộng một lần, kể cả ra thiếu giờ", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      const v1 = await rules.ruleSetFor(tx, "2026-11-16")
      await ev(tx, c.id, "IN", "2026-11-16", "08:30")
      await tx.rewardBox.create({ data: { userId: c.id, workDate: D("2026-11-16"), ruleSetId: v1.id, tier: "COMMON", pointsDrawn: 3, points: 3 } })
      await ev(tx, c.id, "OUT", "2026-11-16", "12:00")
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      expect((await daily.dayRewards(tx, c.id, "2026-11-16")).box).toMatchObject({ status: "CREDITED", credited: 3 })
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      expect(await ledger.balanceOf(tx, c.id)).toBe(3)
    }))

  it("AC-043 (PO đổi 13/11) mọi giờ chấm vào ngày làm việc đều có hộp — 09:10, 19:23 vẫn có; AC-038 Chủ nhật không có hộp (T2–T7 từ 16/11)", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      expect(await workDay(tx, c.id, "2026-11-16", "09:10", null)).not.toBeNull()
      expect(await workDay(tx, c.id, "2026-11-17", "19:23", null)).not.toBeNull()
      expect(await workDay(tx, c.id, "2026-11-22", "08:00", null)).toBeNull() // Chủ nhật
      // Bù công (không tự chấm) → không hộp
      expect(await workDay(tx, c.id, "2026-11-18", "08:30", null, undefined, "CORRECTION")).toBeNull()
      expect(await tx.rewardBox.count({ where: { userId: c.id } })).toBe(2)
    }))

  it("AC-044 đã có 148 điểm hộp trong tháng, mở hộp ra 6 → chỉ ghi 2 (\"Đã chạm trần điểm hộp tháng này\")", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      const v1 = await rules.ruleSetFor(tx, "2026-11-02")
      for (const [date, points] of [["2026-11-02", 50], ["2026-11-03", 50], ["2026-11-04", 48]] as const) {
        await tx.rewardBox.create({ data: { userId: c.id, workDate: D(date), ruleSetId: v1.id, tier: "JACKPOT", pointsDrawn: points, points, status: "CREDITED" } })
      }
      const box = await workDay(tx, c.id, "2026-11-16", "08:30", null, rigged(7000, 1))
      expect(box).toMatchObject({ pointsDrawn: 6, points: 2 })
      expect((await daily.dayRewards(tx, c.id, "2026-11-16")).box).toMatchObject({ monthCapped: true, points: 2 })
    }))

  it("AC-045 đã trúng Jackpot trong tháng → lần quay sau không ra Jackpot; công ty đủ 5 Jackpot → người khác cũng không", () =>
    inRollback(async (tx) => {
      const v1 = await rules.ruleSetFor(tx, "2026-11-02")
      const c = await newUser(tx, "C")
      await tx.rewardBox.create({ data: { userId: c.id, workDate: D("2026-11-02"), ruleSetId: v1.id, tier: "JACKPOT", pointsDrawn: 50, points: 50 } })
      const forced = rigged(9999) // ô Jackpot
      expect((await workDay(tx, c.id, "2026-11-16", "08:30", null, forced))?.tier).not.toBe("JACKPOT")

      // Công ty: đếm các Jackpot đã có trong tháng 11 (database dev) rồi bù cho đủ 5
      const existing = await tx.rewardBox.count({ where: { tier: "JACKPOT", status: { not: "CANCELLED" }, workDate: { gte: D("2026-11-01"), lt: D("2026-12-01") } } })
      for (let i = existing; i < 5; i++) {
        const u = await newUser(tx, `J${i}`)
        await tx.rewardBox.create({ data: { userId: u.id, workDate: D("2026-11-03"), ruleSetId: v1.id, tier: "JACKPOT", pointsDrawn: 50, points: 50 } })
      }
      const b = await newUser(tx, "B")
      expect((await workDay(tx, b.id, "2026-11-16", "08:30", null, forced))?.tier).not.toBe("JACKPOT")
      // Tháng sau (12/2026) chưa ai trúng → được Jackpot
      const d = await newUser(tx, "D", "2026-12-01")
      expect((await workDay(tx, d.id, "2026-12-01", "08:30", null, forced))?.tier).toBe("JACKPOT")
    }))

  // ===== FR-015 dư công =====

  it("AC-049 → AC-051 dư công theo bậc; giờ ra đổi (bù công — M12-04) ghi giao dịch chênh lệch (17:41 → +2, 18:45 → +6 = 8, 20:30 → +4 = 12)", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await workDay(tx, c.id, "2026-11-16", "08:30", "17:41")
      expect(await ledger.dayTotal(tx, c.id, "OVERTIME", "2026-11-16")).toBe(2)
      for (const [out, total] of [["18:45", 8], ["20:30", 12], ["17:50", 12]] as const) {
        await ev(tx, c.id, "OUT", "2026-11-16", out)
        await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
        expect(await ledger.dayTotal(tx, c.id, "OVERTIME", "2026-11-16")).toBe(total)
      }
      const ot = await tx.pointTransaction.findMany({ where: { userId: c.id, source: "OVERTIME" }, orderBy: { createdAt: "asc" } })
      expect(ot.map((t) => t.amount)).toEqual([2, 6, 4])
      // AC-048: dư 10 phút → 0
      const b = await newUser(tx, "B")
      await workDay(tx, b.id, "2026-11-16", "08:30", "17:40")
      expect(await ledger.dayTotal(tx, b.id, "OVERTIME", "2026-11-16")).toBe(0)
    }))

  it("AC-052 đã có 145 điểm dư công trong tháng, hôm nay dư 75 phút → chỉ ghi +5", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await tx.pointTransaction.create({ data: { userId: c.id, amount: 145, source: "OVERTIME", workDate: D("2026-11-02") } })
      await workDay(tx, c.id, "2026-11-16", "08:30", "18:45")
      expect(await ledger.dayTotal(tx, c.id, "OVERTIME", "2026-11-16")).toBe(5)
    }))

  it("AC-053 ngày có giờ ra từ đơn bù công đã duyệt, dư 60 phút → 0 điểm dư công (và không cộng điểm treo vào giờ ra bù công)", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await workDay(tx, c.id, "2026-11-16", "08:30", null)
      await ev(tx, c.id, "OUT", "2026-11-16", "18:30", "CORRECTION")
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-16", today: "2026-11-16", timeZone: TZ })
      expect(await ledger.dayTotal(tx, c.id, "OVERTIME", "2026-11-16")).toBe(0)
    }))

  // ===== FR-016 chuỗi + mốc =====

  it("AC-054, AC-139, AC-140 chuỗi qua ngày đổi quy tắc (v2 từ 18/11): 16–17/11 chưa có điểm; ngày 3 (18/11) +10, ngày 4 +10, ngày 5 +60; chốt lại không trả trùng", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await workDay(tx, c.id, "2026-11-16", "08:30", "17:30")
      await workDay(tx, c.id, "2026-11-17", "08:30", "17:30")
      // 16–17/11 theo quy tắc v1: chỉ thưởng mốc 5/10/15/20, không có điểm mỗi ngày (AC-140 — không truy thu khi sang v2)
      expect(await tx.pointTransaction.count({ where: { userId: c.id, source: "STREAK" } })).toBe(0)
      await workDay(tx, c.id, "2026-11-18", "08:30", "17:30")
      const v3 = await streak.streakView(tx, { userId: c.id, today: "2026-11-18", timeZone: TZ })
      expect(v3).toMatchObject({ current: 3, started: true, startDays: 3, dailyPoints: 10, next: { level: 5, points: 50, remaining: 2 } })
      await workDay(tx, c.id, "2026-11-19", "08:30", "17:30")
      expect((await streak.streakView(tx, { userId: c.id, today: "2026-11-19", timeZone: TZ })).current).toBe(4)

      await workDay(tx, c.id, "2026-11-20", "08:30", "17:30")
      const view = await streak.streakView(tx, { userId: c.id, today: "2026-11-20", timeZone: TZ })
      expect(view).toMatchObject({ current: 5, next: { level: 10, points: 100, remaining: 5 } })
      const ms = await tx.pointTransaction.findMany({ where: { userId: c.id, source: "STREAK" }, orderBy: { streakLevel: "asc" } })
      expect(ms.map((m) => [m.streakLevel, m.amount, m.workDate?.toISOString().slice(0, 10)])).toEqual([
        [3, 10, "2026-11-18"], [4, 10, "2026-11-19"], [5, 60, "2026-11-20"],
      ])
      expect((await daily.dayRewards(tx, c.id, "2026-11-20")).milestones).toEqual([{ level: 5, amount: 60, capped: false, bonus: true }])
      expect((await daily.dayRewards(tx, c.id, "2026-11-19")).milestones).toEqual([{ level: 4, amount: 10, capped: false, bonus: false }])
      // Thứ 7 21/11 là ngày làm việc (T2–T7 từ 16/11), chưa chấm (hôm nay) → vẫn 5; chốt lại không thêm giao dịch
      expect((await streak.streakView(tx, { userId: c.id, today: "2026-11-21", timeZone: TZ })).current).toBe(5)
      await daily.settleDay(tx, { userId: c.id, date: "2026-11-20", today: "2026-11-20", timeZone: TZ })
      expect(await tx.pointTransaction.count({ where: { userId: c.id, source: "STREAK" } })).toBe(3)
      // Dải T2–T7 tuần này: 5 ngày ✓, Thứ 7 chưa tới
      const thisWeek = (await streak.streakView(tx, { userId: c.id, today: "2026-11-20", timeZone: TZ })).strip[1]!
      expect(thisWeek.map((x) => x.mark)).toEqual(["on", "on", "on", "on", "on", "future"])
    }))

  it("AC-055 chuỗi đứt khi đi muộn (lần đầu trong tháng được ❄️ đóng băng — AC-151); AC-036 ngày lễ 24/11 giữ chuỗi", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C", "2026-11-19")
      await workDay(tx, c.id, "2026-11-19", "08:30", "17:30")
      await workDay(tx, c.id, "2026-11-20", "08:30", "17:30")
      await workDay(tx, c.id, "2026-11-21", "08:30", "17:30") // Thứ 7 — ngày làm việc từ 16/11
      await workDay(tx, c.id, "2026-11-23", "08:30", "17:30")
      // Chủ nhật 22/11 giữ; 24/11 là ngày lễ trong seed (Q-26) — không chấm vẫn giữ
      expect((await streak.streakView(tx, { userId: c.id, today: "2026-11-24", timeZone: TZ })).current).toBe(4)
      // BR-013 sửa 18/11: lần đứt đầu tiên của tháng được ❄️ đóng băng — chuỗi giữ 4
      await workDay(tx, c.id, "2026-11-25", "09:10", "18:30")
      const frozen = await streak.streakView(tx, { userId: c.id, today: "2026-11-25", timeZone: TZ })
      expect(frozen).toMatchObject({ current: 4, brokeToday: false, frozeToday: true, freezeUsed: true })
      // Lần đứt thứ hai trong tháng → về 0
      await workDay(tx, c.id, "2026-11-26", "09:10", "18:30")
      const v = await streak.streakView(tx, { userId: c.id, today: "2026-11-26", timeZone: TZ })
      expect(v).toMatchObject({ current: 0, brokeToday: true })
    }))

  it("AC-072 đã có 1.495 điểm trong tháng từ mọi nguồn → nhận điểm chuỗi ngày 5 (+60) → chỉ ghi +5, lịch sử ghi \"Chạm trần tổng tháng\"", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      for (const date of ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19"]) await workDay(tx, c.id, date, "08:30", "17:30") // hộp Khá
      // Hộp Khá: v2 (16–18/11) 5–8 → 6; v3 (từ 19/11) 11–20 → 12. 3 × 6 + 12 + chuỗi ngày 3, 4 (18–19/11) × 10
      expect(await ledger.monthEarned(tx, c.id, "2026-11-19")).toBe(50)
      // Bù cho đủ: sau hộp 12 của ngày 20/11 sẽ là 1.495 điểm trong tháng
      await tx.pointTransaction.create({ data: { userId: c.id, amount: 1495 - 12 - 50, source: "OVERTIME", workDate: D("2026-11-02") } })
      await workDay(tx, c.id, "2026-11-20", "08:30", "17:30")
      const ms = await tx.pointTransaction.findMany({ where: { userId: c.id, source: "STREAK", workDate: D("2026-11-20") } })
      expect(ms).toHaveLength(1)
      expect(ms[0]).toMatchObject({ amount: 5, streakLevel: 5, reason: "Chạm trần tổng tháng" })
      expect(await ledger.monthEarned(tx, c.id, "2026-11-20")).toBe(1500)
      // Đã chạm trần: điểm tự động sau đó trong tháng không được cộng; tháng sau tính lại từ 0
      expect(await ledger.award(tx, { userId: c.id, source: "OVERTIME", amount: 2, workDate: "2026-11-23", totalCap: 1500 })).toMatchObject({ amount: 0, capped: true })
      expect(await ledger.award(tx, { userId: c.id, source: "OVERTIME", amount: 2, workDate: "2026-12-01", totalCap: 1500 })).toMatchObject({ amount: 2, capped: false })
    }))

  // ===== FR-019 ví =====

  it("AC-067 số dư 100 → nhận hộp và điểm chuỗi → số dư cộng đúng; lịch sử có từng dòng với nguồn và ngày", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await wallet.adjustPoints(tx, hr, { userId: c.id, amount: 100, reason: "Số dư đầu kỳ (thử)" })
      await workDay(tx, c.id, "2026-11-16", "08:30", "17:30", rigged(7000, 1)) // +6 hộp
      // Hộp Thường điểm thấp nhất: v2 (17, 18/11) +2; v3 (19, 20/11 — PO 18/11: thấp nhất +5) +5
      for (const date of ["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"]) await workDay(tx, c.id, date, "08:30", "17:30", rigged(0, 0))
      const w = await wallet.getWallet(tx, { id: c.id, permissions: [] }, { userId: c.id, page: 1 })
      // Chuỗi (v2 từ 18/11): ngày 3 (18/11) +10, ngày 4 +10, ngày 5 +60 (10 + mốc 50)
      expect(w.balance).toBe(100 + 6 + 2 * 2 + 2 * 5 + 10 + 10 + 60)
      expect(w.history.find((h) => h.source === "STREAK")).toMatchObject({ amount: 60, streakLevel: 5, workDate: "2026-11-20" })
      expect(w.history.find((h) => h.source === "BOX" && h.workDate === "2026-11-16")).toMatchObject({ amount: 6 })
      expect(w.history.at(-1)).toMatchObject({ source: "ADJUSTMENT", amount: 100, createdBy: "HR" })
    }))

  it("AC-068 nhân viên B gọi API ví của C → 403 FORBIDDEN, không trả dữ liệu; HR xem được", () =>
    inRollback(async (tx) => {
      const b = await newUser(tx, "B")
      const c = await newUser(tx, "C")
      await expect(wallet.getWallet(tx, { id: b.id, permissions: [] }, { userId: c.id, page: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" })
      await expect(wallet.getWallet(tx, { id: b.id, permissions: ["timesheet.detail"] }, { userId: c.id, page: 1 })).resolves.toMatchObject({ balance: 0 })
    }))

  it("API-040 điều chỉnh tay: tự điều chỉnh bị chặn, thiếu lý do bị chặn, trừ quá số dư bị chặn; hợp lệ → giao dịch + nhật ký", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await expect(wallet.adjustPoints(tx, hr, { userId: hr.id, amount: 10, reason: "x" })).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await expect(wallet.adjustPoints(tx, hr, { userId: c.id, amount: 10, reason: "   " })).rejects.toMatchObject({ code: "REASON_REQUIRED" })
      await expect(wallet.adjustPoints(tx, hr, { userId: c.id, amount: -1, reason: "Trừ" })).rejects.toMatchObject({ code: "INSUFFICIENT_POINTS" })
      await expect(wallet.adjustPoints(tx, hr, { userId: c.id, amount: 0, reason: "x" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      const r = await wallet.adjustPoints(tx, hr, { userId: c.id, amount: 12, reason: "Bù điểm hộp do lỗi máy chủ", workDate: "2026-11-16" })
      expect(r.balance).toBe(12)
      const log = await tx.auditLog.findFirst({ where: { actorId: hr.id, action: "point.adjust" } })
      expect(log).toMatchObject({ targetId: c.id, reason: "Bù điểm hộp do lỗi máy chủ", after: { amount: 12, balance: 12 } })
    }))

  // ===== FR-013 lời chúc =====

  it("AC-041 Admin xoá hết câu chúc → chấm vào hiện câu mặc định, không lỗi; API-038/039 ghi nhật ký", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const g = await greetings.upsertGreeting(tx, admin, { kind: "MORNING", text: "  Chào  {ten}!  ", active: true })
      expect(g.text).toBe("Chào {ten}!")
      await expect(greetings.upsertGreeting(tx, admin, { kind: "MORNING", text: "Chào {name}", active: true })).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      await greetings.deleteGreeting(tx, admin, g.id)
      expect((await tx.auditLog.findMany({ where: { actorId: admin.id } })).map((l) => l.action)).toEqual(["greeting.upsert", "greeting.delete"])

      await tx.greeting.deleteMany({})
      expect(await greetings.greetingFor(tx, "MORNING", "e1", { name: "Thuận", streak: 8, points: 6 })).toBe(
        "Chào Thuận! Chúc bạn một ngày làm việc thật vui ☀️ 🔥 8 ngày · 🎁 +6 điểm",
      )
    }))

  it("FR-013 kho seed có câu sáng + tạm biệt; chỉ chọn câu đang bật", async () => {
    const rows = await greetings.listGreetings(db)
    expect(rows.filter((r) => r.kind === "MORNING" && r.active).length).toBeGreaterThan(0)
    expect(rows.filter((r) => r.kind === "GOODBYE" && r.active).length).toBeGreaterThan(0)
  })

  // ===== API-016 tích hợp =====

  it("API-016 biên nhận có lời chúc, điểm của ngày, chuỗi (chấm thật bằng Passkey giả lập, giờ hiện tại)", () =>
    inRollback(async (tx) => {
      await tx.$executeRaw`INSERT INTO office_networks (id, cidr, kind, label) VALUES (gen_random_uuid(), '198.51.100.0/24', 'ALLOW', 'vitest văn phòng')`
      const c = await tx.user.create({ data: { ssoSubject: `vitest-${randomUUID()}`, email: `vitest-${randomUUID().slice(0, 8)}@example.test`, fullName: "Trần Thị Sương" } })
      const cred = softCredential()
      await tx.device.create({
        data: {
          userId: c.id, label: "iPhone", status: "ACTIVE", credentialId: cred.credentialId, credentialPublicKey: cred.cosePublicKey,
          signCount: BigInt(0), transports: ["internal"], backupEligible: false, backupState: false, reviewedAt: new Date(),
        },
      })
      const ctx = { userId: c.id, ip: "198.51.100.20", timeZone: TZ, rp, enforceWindow: false }
      const s = await check.startCheck(tx, ctx, "IN")
      if (s.mode !== "PASSKEY") throw new Error("expected PASSKEY")
      const key = randomUUID()
      const r = await check.submitCheck(tx, ctx, { kind: "IN", assertion: softAssertion(cred, { ...rp, challenge: s.options.challenge }), idempotencyKey: key })
      // AC-039 lời chúc gọi bằng tên (từ cuối của họ tên), không cả họ tên
      expect(r.greeting).toContain("Sương")
      expect(r.greeting).not.toContain("Trần Thị")
      expect(r.streak).toMatchObject({ current: 0, next: { level: 5 } })
      expect(r.rewards).toHaveProperty("box")
      // Bấm lặp → cùng câu chúc, cùng hộp
      const again = await check.submitCheck(tx, ctx, { kind: "IN", assertion: softAssertion(cred, { ...rp, challenge: s.options.challenge }), idempotencyKey: key })
      expect(again).toMatchObject({ replay: true, greeting: r.greeting, rewards: r.rewards })
      const status = await check.getTodayStatus(tx as never, c.id, TZ)
      expect(status.streak.strip).toHaveLength(2)
      expect(status.rewards.box?.tier ?? null).toBe(r.rewards.box?.tier ?? null)
    }))
})
