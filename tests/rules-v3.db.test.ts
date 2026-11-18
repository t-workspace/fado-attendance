/**
 * Test có database — Epic M14 quy tắc chấm công v3 (PO 18/11/2026): gỡ lần chấm nhầm (FR-053, API-067 — AC-149), đơn làm ngày
 * nghỉ (FR-052, BR-038 — AC-148). Mỗi test chạy trong transaction rồi rollback; "hôm nay" truyền vào. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("M14 quy tắc chấm công v3 (database)", async () => {
  const { db } = await import("@/lib/db")
  const req = await import("@/features/requests/requests")
  const { computeDays } = await import("@/features/attendance/days")
  const { voidAttendanceEvent } = await import("@/features/attendance/void-event")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string, managerId?: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: `${name} ${t}`, ...(managerId ? { assignments: { create: { isPrimary: true, manager: { connect: { id: managerId } }, company: { connectOrCreate: { where: { name: "Cty kiểm thử" }, create: { name: "Cty kiểm thử" } } } } } } : {}) } })
  }
  const ev = async (tx: Tx, userId: string, kind: "IN" | "OUT", date: string, hm: string) => {
    const [row] = await tx.$queryRaw<{ id: string }[]>`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES
      (gen_random_uuid(), ${userId}::uuid, ${kind}::attendance_kind, ${new Date(`${date}T${hm}:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid) RETURNING id`
    return row!.id
  }
  const one = async (tx: Tx, userId: string, date: string, today: string) =>
    (await computeDays(tx, { userId, from: date, to: date, today, timeZone: TZ }))[0]!

  it("AC-149 HR gỡ lần ra nhầm → chấm ra lại được; gỡ lần vào → gỡ luôn lần ra; không gỡ của mình, không gỡ ngày đã chốt, bắt buộc lý do", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const e = await newUser(tx, "E")
      const date = "2026-11-23"
      await ev(tx, e.id, "IN", date, "08:30")
      const out = await ev(tx, e.id, "OUT", date, "10:05")
      expect(await one(tx, e.id, date, "2026-11-24")).toMatchObject({ status: "HALF", credit: 0.5 })

      await expect(voidAttendanceEvent(tx, hr, { eventId: out, reason: "  " }, "2026-11-23", TZ)).rejects.toMatchObject({ code: "REASON_REQUIRED" })
      await expect(voidAttendanceEvent(tx, e, { eventId: out, reason: "Tự gỡ" }, "2026-11-23", TZ)).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      expect(await voidAttendanceEvent(tx, hr, { eventId: out, reason: "Bấm chấm ra nhầm lúc 10:05" }, "2026-11-23", TZ)).toEqual({ voided: 1 })
      await expect(voidAttendanceEvent(tx, hr, { eventId: out, reason: "Lần nữa" }, "2026-11-23", TZ)).rejects.toMatchObject({ code: "INVALID_STATE" })
      const log = await tx.auditLog.findFirstOrThrow({ where: { targetId: out, action: "attendance_event.void" } })
      expect(log).toMatchObject({ actorId: hr.id, reason: "Bấm chấm ra nhầm lúc 10:05" })

      // Unique một-OUT-mỗi-ngày chỉ tính lần chưa gỡ → chấm ra lại được
      await ev(tx, e.id, "OUT", date, "17:30")
      expect(await one(tx, e.id, date, "2026-11-24")).toMatchObject({ status: "ON_TIME", credit: 1 })

      // Gỡ lần vào → lần ra cùng ngày cũng được gỡ
      const inId = (await tx.attendanceEvent.findFirstOrThrow({ where: { userId: e.id, kind: "IN", voidedAt: null } })).id
      expect(await voidAttendanceEvent(tx, hr, { eventId: inId, reason: "Chấm nhầm ngày" }, "2026-11-23", TZ)).toEqual({ voided: 2 })
      expect(await tx.attendanceEvent.count({ where: { userId: e.id, voidedAt: null } })).toBe(0)

      // Ngày thuộc kỳ đã chốt (BR-036): từ 28/11 không gỡ được ngày ≤ 27/11
      const old = await ev(tx, e.id, "IN", "2026-11-24", "08:30")
      await expect(voidAttendanceEvent(tx, hr, { eventId: old, reason: "Muộn quá" }, "2026-11-28", TZ)).rejects.toMatchObject({ code: "PERIOD_LOCKED" })
    }))

  it("AC-148 đơn làm ngày nghỉ: chỉ ngày nghỉ, một đơn mỗi ngày; manager duyệt → Chủ nhật tính LC / TC; có đơn thì bù công ngày nghỉ được", () =>
    inRollback(async (tx) => {
      const m = await newUser(tx, "M")
      const c = await newUser(tx, "C", m.id)
      const sun = "2026-11-22"
      await expect(req.submitRequest(tx, c, { kind: "OFFDAY", workDate: "2026-11-23", mode: "SHIFT", reason: "Trực" }, "2026-11-20")).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      const r = await req.submitRequest(tx, c, { kind: "OFFDAY", workDate: sun, mode: "OVERTIME", reason: "Kiểm kê kho" }, "2026-11-20")
      expect(r.status).toBe("PENDING")
      await expect(req.submitRequest(tx, c, { kind: "OFFDAY", workDate: sun, mode: "SHIFT", reason: "Lần 2" }, "2026-11-20")).rejects.toMatchObject({ code: "REQUEST_OVERLAP" })
      expect((await req.listPendingRequests(tx, m.id, ["OFFDAY"])).find((x) => x.id === r.id)).toMatchObject({ kind: "OFFDAY", offdayMode: "OVERTIME" })

      await ev(tx, c.id, "IN", sun, "07:00")
      await ev(tx, c.id, "OUT", sun, "12:00")
      expect(await one(tx, c.id, sun, "2026-11-23")).toMatchObject({ status: "DAY_OFF", credit: 0 }) // chưa duyệt → chưa tính
      await req.reviewRequest(tx, m, "OFFDAY", r.id, "APPROVE", undefined, { today: "2026-11-23", timeZone: TZ })
      expect(await one(tx, c.id, sun, "2026-11-23")).toMatchObject({ status: "OFFDAY_OT", symbol: "TC", credit: 0, offdayMinutes: 300 })

      // Chủ nhật sau: có đơn Tính công đang chờ → quên chấm ra thì bù công được
      const sun2 = "2026-11-29"
      await req.submitRequest(tx, c, { kind: "OFFDAY", workDate: sun2, mode: "SHIFT", reason: "Làm theo ca" }, "2026-11-28")
      await ev(tx, c.id, "IN", sun2, "08:30")
      const fix = await req.submitRequest(tx, c, { kind: "CORRECTION", workDate: sun2, outTime: "17:30", reason: "Quên chấm ra" }, "2026-11-30", {
        now: new Date("2026-11-30T09:00:00+07:00"), timeZone: TZ,
      })
      expect(fix.status).toBe("PENDING")
    }))
})
