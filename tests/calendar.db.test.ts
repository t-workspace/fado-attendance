/**
 * Test có database — FR-012 lịch làm việc (API-021, API-022, seed lễ, CHECK) và FR-011 trạng thái ngày trên SCR-002 / biên nhận.
 * Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"
import { softAssertion, softCredential } from "./helpers/soft-authenticator"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const rp = { rpID: "localhost", origin: "http://localhost:3000" }
const OFFICE_IP = "198.51.100.20"

describe.skipIf(!hasDb)("FR-012 lịch làm việc, FR-011 trạng thái ngày (database)", async () => {
  const { db } = await import("@/lib/db")
  const cal = await import("@/features/attendance/calendar")
  const check = await import("@/features/attendance/check")
  const { localDate } = await import("@/lib/time")
  const { isWeekend } = await import("@/features/attendance/engine/workday")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 60_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name } })
  }
  const ctx = (userId: string) => ({ userId, ip: OFFICE_IP, timeZone: TZ, rp, enforceWindow: false })

  /** C có thiết bị đang dùng + mạng văn phòng; chấm bằng Passkey giả lập. */
  async function setupChecker(tx: Tx) {
    await tx.$executeRaw`INSERT INTO office_networks (id, cidr, kind, label) VALUES (gen_random_uuid(), '198.51.100.0/24', 'ALLOW', 'vitest văn phòng')`
    const c = await newUser(tx, "C")
    const cred = softCredential()
    await tx.device.create({
      data: {
        userId: c.id, label: "iPhone", status: "ACTIVE", credentialId: cred.credentialId, credentialPublicKey: cred.cosePublicKey,
        signCount: BigInt(0), transports: ["internal"], backupEligible: false, backupState: false, reviewedAt: new Date(),
      },
    })
    const checkIn = async (kind: "IN" | "OUT") => {
      const s = await check.startCheck(tx, ctx(c.id), kind)
      if (s.mode !== "PASSKEY") throw new Error("expected PASSKEY")
      return check.submitCheck(tx, ctx(c.id), { kind, assertion: softAssertion(cred, { ...rp, challenge: s.options.challenge }), idempotencyKey: randomUUID() })
    }
    return { c, checkIn }
  }

  it("FR-012 seed lễ 2026–2027 có sẵn (01/01/2027 là ngày lễ — dùng cho AC-036)", async () => {
    const days = await cal.calendarMap(db, "2026-01-01", "2027-12-31")
    expect(days.get("2027-01-01")).toEqual({ kind: "HOLIDAY", name: "Tết Dương lịch" })
    expect(days.get("2027-02-10")?.kind).toBe("COMPENSATORY_OFF")
    expect(days.size).toBeGreaterThanOrEqual(20)
  })

  it("AC-036 / API-021 Admin khai ngày lễ → lưu, sửa lại cùng ngày, ghi nhật ký; API-022 xoá", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      await tx.calendarDay.deleteMany({ where: { date: new Date("2030-01-01T00:00:00Z") } })
      expect(await cal.upsertCalendarDay(tx, admin, { date: "2030-01-01", kind: "HOLIDAY", name: " Tết Dương lịch " })).toEqual({
        date: "2030-01-01", kind: "HOLIDAY", name: "Tết Dương lịch",
      })
      await cal.upsertCalendarDay(tx, admin, { date: "2030-01-01", kind: "COMPENSATORY_OFF", name: "Nghỉ bù" })
      expect(await cal.calendarEntry(tx, "2030-01-01")).toEqual({ kind: "COMPENSATORY_OFF", name: "Nghỉ bù" })
      await cal.deleteCalendarDay(tx, admin, "2030-01-01")
      expect(await cal.calendarEntry(tx, "2030-01-01")).toBeNull()
      const logs = await tx.auditLog.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: "asc" } })
      expect(logs.map((l) => l.action)).toEqual(["calendar_day.upsert", "calendar_day.upsert", "calendar_day.delete"])
      expect(logs[1]).toMatchObject({ before: { kind: "HOLIDAY" }, after: { kind: "COMPENSATORY_OFF" } })
      await expect(cal.deleteCalendarDay(tx, admin, "2030-01-01")).rejects.toMatchObject({ code: "NOT_FOUND" })
    }))

  it("API-021 (T2–T7 từ 16/11/2026) làm bù vào ngày thường / nghỉ bù vào Chủ nhật / tên trống → báo lỗi, không lưu; database cũng chặn (CHECK)", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      await expect(cal.upsertCalendarDay(tx, admin, { date: "2030-01-02", kind: "MAKEUP_WORKDAY", name: "Làm bù" })).rejects.toMatchObject({
        code: "VALIDATION_ERROR", message: "Ngày làm bù phải là Chủ nhật",
      })
      await expect(cal.upsertCalendarDay(tx, admin, { date: "2030-01-06", kind: "COMPENSATORY_OFF", name: "Nghỉ bù" })).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      })
      await expect(cal.upsertCalendarDay(tx, admin, { date: "2030-01-05", kind: "HOLIDAY", name: "  " })).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      expect(await tx.calendarDay.count({ where: { date: { gte: new Date("2030-01-01T00:00:00Z"), lte: new Date("2030-01-31T00:00:00Z") } } })).toBe(0)
      // Ghi thẳng vào database (bỏ qua code) vẫn bị CHECK chặn — câu lệnh cuối vì lỗi hủy transaction
      await expect(
        tx.$executeRaw`INSERT INTO calendar_days (date, kind, name, updated_at) VALUES ('2030-01-02', 'MAKEUP_WORKDAY', 'x', now())`,
      ).rejects.toThrow(/calendar_days_makeup_weekend_check/)
    }))

  it("AC-038 hôm nay không phải ngày làm việc → chấm vẫn ghi nhận, biên nhận báo \"Hôm nay không phải ngày làm việc\", 0 công", () =>
    inRollback(async (tx) => {
      const today = localDate(new Date(), TZ)
      const weekend = isWeekend(today) // ngày nghỉ hằng tuần theo BR-009 (Thứ 7 là ngày làm việc từ 14/11)
      await tx.calendarDay.deleteMany({ where: { date: new Date(`${today}T00:00:00Z`) } })
      // Ngày thường: khai nghỉ bù; cuối tuần: để trống (đúng AC-038)
      if (!weekend) await tx.calendarDay.create({ data: { date: new Date(`${today}T00:00:00Z`), kind: "COMPENSATORY_OFF", name: "vitest nghỉ bù" } })
      const { c, checkIn } = await setupChecker(tx)
      const r = await checkIn("IN")
      expect(r.workday).toBe(false)
      if (!weekend) expect(r.calendarName).toBe("vitest nghỉ bù")
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(1)
      const status = await check.getTodayStatus(tx as never, c.id, TZ)
      expect(status.day).toMatchObject({ workday: false, status: weekend ? "DAY_OFF" : "HOLIDAY" })
      expect(status.day.onTime).toBe(false)
    }))

  it("FR-011 SCR-002 hôm nay: chưa chấm → Chưa chấm; đã vào → Đang làm; ra → trạng thái ngày + công trên biên nhận", () =>
    inRollback(async (tx) => {
      const today = localDate(new Date(), TZ)
      const weekend = isWeekend(today) // ngày nghỉ hằng tuần theo BR-009 (Thứ 7 là ngày làm việc từ 14/11)
      await tx.calendarDay.deleteMany({ where: { date: new Date(`${today}T00:00:00Z`) } })
      // Cuối tuần: khai làm bù để hôm nay là ngày làm việc (AC-037)
      if (weekend) await tx.calendarDay.create({ data: { date: new Date(`${today}T00:00:00Z`), kind: "MAKEUP_WORKDAY", name: "vitest làm bù" } })
      const { c, checkIn } = await setupChecker(tx)
      expect((await check.getTodayStatus(tx as never, c.id, TZ)).day.status).toBe("NOT_CHECKED_IN")
      const r = await checkIn("IN")
      expect(r.workday).toBe(true)
      expect((await check.getTodayStatus(tx as never, c.id, TZ)).day.status).toBe("IN_PROGRESS")
      const out = await checkIn("OUT")
      // Cùng transaction nên vào = ra (now() cố định) → 0 phút: Thiếu công, 0 công
      expect(out).toMatchObject({ kind: "OUT", workday: true, dayStatus: "SHORT", credit: 0 })
      expect((await check.getTodayStatus(tx as never, c.id, TZ)).day).toMatchObject({ status: "SHORT", workMinutes: 0 })
    }))
})
