/**
 * Test có database — M9-01 đơn nghỉ phép (FR-033, BR-025, FR-026) và M9-07 đơn làm việc tại nhà (BR-033).
 * Mỗi test chạy trong transaction rồi rollback; "hôm nay" truyền vào. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const TODAY = "2026-11-18" // Thứ 4

describe.skipIf(!hasDb)("M9-01 / M9-07 đơn nghỉ phép + WFH (database)", async () => {
  const { db } = await import("@/lib/db")
  const req = await import("@/features/requests/requests")
  const { computeDays } = await import("@/features/attendance/days")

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
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, ...(managerId ? { assignments: { create: { isPrimary: true, manager: { connect: { id: managerId } }, company: { connectOrCreate: { where: { name: "Cty kiểm thử" }, create: { name: "Cty kiểm thử" } } } } } } : {}) } })
  }
  const leave = (fromDate: string, toDate = fromDate, part: "FULL" | "AM" | "PM" = "FULL") =>
    ({ kind: "LEAVE" as const, fromDate, toDate, part, leaveType: "ANNUAL" as const, reason: "Việc nhà" })
  const wfh = (fromDate: string, toDate = fromDate, part: "FULL" | "AM" | "PM" = "FULL") =>
    ({ kind: "WFH" as const, fromDate, toDate, part, reason: "Chờ thợ sửa điện" })

  it("AC-105 tạo đơn nghỉ → Chờ duyệt, ghi nhật ký; HR duyệt → ngày tính P; idempotency trả đơn cũ", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      const input = { ...leave("2026-11-19"), idempotencyKey: randomUUID() }
      const r = await req.submitRequest(tx, c, input, TODAY)
      expect(r.status).toBe("PENDING")
      expect((await req.submitRequest(tx, c, input, TODAY)).id).toBe(r.id)
      expect(await tx.leaveRequest.count({ where: { userId: c.id } })).toBe(1)
      expect(await tx.auditLog.count({ where: { actorId: c.id, action: "leave_request.create" } })).toBe(1)

      await req.reviewRequest(tx, hr, "LEAVE", r.id, "APPROVE", undefined, { today: "2026-11-20", timeZone: TZ })
      const [day] = await computeDays(tx, { userId: c.id, from: "2026-11-19", to: "2026-11-19", today: "2026-11-20", timeZone: TZ })
      expect(day).toMatchObject({ status: "LEAVE", symbol: "P" })
      await expect(req.reviewRequest(tx, hr, "LEAVE", r.id, "REJECT", "x", { today: "2026-11-20", timeZone: TZ })).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("AC-105 nửa sáng 17/11 duyệt, làm 13:00–17:30 → 0,5 công + P½, chuỗi giữ; AC-107 phép cả ngày 18/11 duyệt → P, chuỗi giữ", () =>
    inRollback(async (tx) => {
      const { streakFor } = await import("@/features/rewards/streak")
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      const cham = (date: string, inHm: string, outHm: string) =>
        tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES
          (gen_random_uuid(), ${c.id}::uuid, 'IN', ${new Date(`${date}T${inHm}:00+07:00`)}, 'DEVICE_EXCEPTION', ${c.id}::uuid),
          (gen_random_uuid(), ${c.id}::uuid, 'OUT', ${new Date(`${date}T${outHm}:00+07:00`)}, 'DEVICE_EXCEPTION', ${c.id}::uuid)`
      await cham("2026-11-16", "08:30", "17:30")
      await cham("2026-11-17", "13:00", "17:30")
      const half = await req.submitRequest(tx, c, leave("2026-11-17", "2026-11-17", "AM"), "2026-11-16")
      const full = await req.submitRequest(tx, c, leave("2026-11-18"), "2026-11-16")
      await req.reviewRequest(tx, hr, "LEAVE", half.id, "APPROVE", undefined, { today: "2026-11-19", timeZone: TZ })
      await req.reviewRequest(tx, hr, "LEAVE", full.id, "APPROVE", undefined, { today: "2026-11-19", timeZone: TZ })
      const days = await computeDays(tx, { userId: c.id, from: "2026-11-16", to: "2026-11-18", today: "2026-11-19", timeZone: TZ })
      expect(days.map((d) => [d.status, d.credit, d.symbol])).toEqual([["ON_TIME", 1, "X"], ["LEAVE_HALF", 0.5, "P½"], ["LEAVE", 0, "P"]])
      const { streak } = await streakFor(tx, { userId: c.id, today: "2026-11-18", timeZone: TZ })
      expect(streak.current).toBe(1) // 16/11 +1, 17/11 và 18/11 giữ
    }))

  it("AC-106 / BR-033 trùng: cùng loại trùng ngày → chặn; nghỉ sáng + WFH chiều cùng ngày → được; WFH cả ngày trùng nghỉ sáng → chặn", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await req.submitRequest(tx, c, leave("2026-11-20", "2026-11-20", "AM"), TODAY)
      await expect(req.submitRequest(tx, c, leave("2026-11-20", "2026-11-20", "PM"), TODAY)).rejects.toMatchObject({ code: "REQUEST_OVERLAP" })
      await expect(req.submitRequest(tx, c, wfh("2026-11-19", "2026-11-21"), TODAY)).rejects.toMatchObject({ code: "REQUEST_OVERLAP" })
      const w = await req.submitRequest(tx, c, wfh("2026-11-20", "2026-11-20", "PM"), TODAY)
      expect(w.status).toBe("PENDING")
      // Database chặn lần nữa (EXCLUDE) khi ghi thẳng bỏ qua code — câu lệnh cuối vì lỗi hủy transaction
      await expect(
        tx.wfhRequest.create({ data: { userId: c.id, fromDate: new Date("2026-11-20T00:00:00Z"), toDate: new Date("2026-11-20T00:00:00Z"), part: "AM", reason: "x" } }),
      ).rejects.toThrow(/wfh_requests_no_overlap|23P01|exclusion/i)
    }))

  it("BR-001 / BR-027 không tự duyệt (ghi .denied ở action); từ chối phải có lý do; người tạo hủy đơn chờ → tạo lại được", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const r = await req.submitRequest(tx, hr, wfh("2026-11-21"), TODAY) // Thứ 7 từ 16/11 là ngày làm việc
      await expect(req.reviewRequest(tx, hr, "WFH", r.id, "APPROVE")).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      const other = await newUser(tx, "HR 2")
      await expect(req.reviewRequest(tx, other, "WFH", r.id, "REJECT", "  ")).rejects.toMatchObject({ code: "REASON_REQUIRED" })
      await expect(req.cancelRequest(tx, other, "WFH", r.id, TODAY)).rejects.toMatchObject({ code: "FORBIDDEN" })
      expect(await req.cancelRequest(tx, hr, "WFH", r.id, TODAY)).toEqual({ status: "CANCELLED" })
      expect((await req.submitRequest(tx, hr, wfh("2026-11-21"), TODAY)).status).toBe("PENDING")
      await tx.employeeAssignment.create({
        data: { isPrimary: true, user: { connect: { id: hr.id } }, manager: { connect: { id: other.id } }, company: { connectOrCreate: { where: { name: "Cty kiểm thử" }, create: { name: "Cty kiểm thử" } } } },
      })
      expect(await req.countPendingRequests(tx, other.id)).toBe(1)
    }))

  it("không có ngày làm việc (Chủ nhật) → báo lỗi; WFH ngày đã qua → báo lỗi", () =>
    inRollback(async (tx) => {
      const c = await newUser(tx, "C")
      await expect(req.submitRequest(tx, c, wfh("2026-11-22"), TODAY)).rejects.toMatchObject({ code: "VALIDATION_ERROR", message: /không có ngày làm việc/ })
      await expect(req.submitRequest(tx, c, wfh("2026-11-17"), TODAY)).rejects.toMatchObject({ code: "VALIDATION_ERROR", message: /từ hôm nay/ })
    }))

  it("BR-033 WFH đã duyệt → ngày gắn cờ wfh, đơn của tôi + hàng chờ HR hiện đúng", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      const r = await req.submitRequest(tx, c, wfh("2026-11-19", "2026-11-19", "AM"), TODAY)
      expect((await req.listPendingRequests(tx, hr.id)).some((x) => x.id === r.id && x.kind === "WFH")).toBe(true)
      await req.reviewRequest(tx, hr, "WFH", r.id, "APPROVE", "OK", { today: TODAY, timeZone: TZ })
      expect(await req.approvedWfhPart(tx, c.id, "2026-11-19")).toBe("AM")
      expect(await req.approvedWfhPart(tx, c.id, "2026-11-20")).toBeNull()
      const mine = await req.listMyRequests(tx, c.id)
      expect(mine[0]).toMatchObject({ kind: "WFH", status: "APPROVED", reviewedBy: "HR", reviewNote: "OK", part: "AM" })
      const [day] = await computeDays(tx, { userId: c.id, from: "2026-11-19", to: "2026-11-19", today: "2026-11-18", timeZone: TZ })
      expect(day).toMatchObject({ wfh: true, status: "UPCOMING" })
    }))
})
