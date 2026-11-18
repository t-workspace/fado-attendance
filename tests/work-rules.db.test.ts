/**
 * Test có database — M12-02 giờ làm việc HR cấu hình (SCR-023, API-055, API-056): lưu theo ngày áp dụng, ngày cũ giữ giờ
 * cũ, kiểm hợp lệ theo trường, nhật ký, xoá bộ chưa áp dụng; công tính theo giờ của từng ngày; M12-04 database chặn lần ra
 * thứ hai. Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))

describe.skipIf(!hasDb)("M12 giờ làm việc theo ngày áp dụng (database)", async () => {
  const { db } = await import("@/lib/db")
  const wr = await import("@/features/attendance/work-rules")
  const { computeDays } = await import("@/features/attendance/days")
  const { DEFAULT_WORK_RULES, LEGACY_WORK_RULES, V2_WORK_RULES } = await import("@/features/attendance/engine/work-minutes")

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
  const ev = (tx: Tx, userId: string, kind: "IN" | "OUT", date: string, t: string) =>
    tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES
      (gen_random_uuid(), ${userId}::uuid, ${kind}::attendance_kind, ${new Date(`${date}T${t}:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid)`

  it("seed: trước 14/11 đúng giờ ≤ 09:00, từ 14/11 giờ làm 08:30–17:30 (hạn muộn 10:15)", () =>
    inRollback(async (tx) => {
      expect(await wr.rulesFor(tx, "2026-11-13")).toEqual(LEGACY_WORK_RULES)
      expect(await wr.rulesFor(tx, "2026-11-14")).toEqual(V2_WORK_RULES)
      expect(await wr.rulesFor(tx, "2026-11-19")).toEqual(DEFAULT_WORK_RULES)
    }))

  it("API-055 HR lưu giờ mới từ 23/11 → ngày trước giữ giờ cũ, từ 23/11 tính theo giờ mới; ghi nhật ký; API-056 xoá bộ chưa áp dụng", () =>
    inRollback(async (tx) => {
      await tx.workSchedule.deleteMany({ where: { effectiveFrom: { gt: new Date("2026-11-14T00:00:00Z") } } })
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      // Đã xoá các bộ sau 14/11 (kể cả bộ v3 19/11) → 21/11 dùng bộ 14/11
      const next = { ...V2_WORK_RULES, workStart: hm("08:00"), lateLimit: hm("10:00"), workEnd: hm("17:00") }
      const saved = await wr.saveWorkSchedule(tx, hr, { ...next, effectiveFrom: "2026-11-23", note: "Giờ mùa đông" }, "2026-11-16")
      expect(await wr.rulesFor(tx, "2026-11-21")).toEqual(V2_WORK_RULES)
      expect(await wr.rulesFor(tx, "2026-11-23")).toEqual(next)

      // Cùng giờ vào 08:20: 21/11 Đúng giờ (08:30), 23/11 Đi muộn (08:00)
      for (const d of ["2026-11-21", "2026-11-23"]) {
        await ev(tx, c.id, "IN", d, "08:20")
        await ev(tx, c.id, "OUT", d, "17:30")
      }
      const days = await computeDays(tx, { userId: c.id, from: "2026-11-21", to: "2026-11-23", today: "2026-11-30", timeZone: TZ })
      expect(days.map((d) => d.status)).toEqual(["ON_TIME", "DAY_OFF", "LATE"])

      const log = await tx.auditLog.findFirstOrThrow({ where: { targetId: saved.id, action: "work_schedule.create" } })
      expect(log).toMatchObject({ actorId: hr.id, reason: "Giờ mùa đông" })
      expect(log.after).toMatchObject({ effectiveFrom: "2026-11-23", workStart: "08:00", lateLimit: "10:00", workEnd: "17:00" })

      // Lưu lại cùng ngày áp dụng → sửa bộ đó (update), không thêm dòng
      await wr.saveWorkSchedule(tx, hr, { ...next, lateLimit: hm("09:45"), effectiveFrom: "2026-11-23" }, "2026-11-16")
      expect(await tx.workSchedule.count({ where: { effectiveFrom: new Date("2026-11-23T00:00:00Z") } })).toBe(1)
      expect((await wr.rulesFor(tx, "2026-11-23")).lateLimit).toBe(hm("09:45"))

      await wr.deleteWorkSchedule(tx, hr, saved.id, "2026-11-16")
      expect(await wr.rulesFor(tx, "2026-11-23")).toEqual(V2_WORK_RULES)
      const current = await tx.workSchedule.findUniqueOrThrow({ where: { effectiveFrom: new Date("2026-11-14T00:00:00Z") } })
      await expect(wr.deleteWorkSchedule(tx, hr, current.id, "2026-11-16")).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("chặn ngày đã qua, giờ sai thứ tự / không đủ 8 tiếng (lỗi theo trường); database CHECK cũng chặn", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      await expect(wr.saveWorkSchedule(tx, hr, { ...DEFAULT_WORK_RULES, effectiveFrom: "2026-11-15" }, "2026-11-16")).rejects.toMatchObject({
        field: "effectiveFrom",
      })
      await expect(
        wr.saveWorkSchedule(tx, hr, { ...DEFAULT_WORK_RULES, workEnd: hm("17:00"), effectiveFrom: "2026-11-20" }, "2026-11-16"),
      ).rejects.toMatchObject({ field: "workEnd", message: expect.stringMatching(/8 tiếng/) })
      await expect(tx.$executeRaw`
        INSERT INTO work_schedules (id, effective_from, check_open, work_start, late_limit, lunch_start, lunch_end, work_end, check_close, updated_at)
        VALUES (gen_random_uuid(), DATE '2027-01-04', 450, 510, 615, 720, 780, 1020, 1200, now())`).rejects.toThrow(/full_day_check/)
    }))
})
