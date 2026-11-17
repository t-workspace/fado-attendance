/**
 * Test có database — phân trang đơn gộp từ nhiều bảng (`pageMyRequests`, quy ước `lib/pagination.ts`, PO 17/11):
 * thứ tự mới nhất trước xuyên bảng, đủ tổng, trang vượt → trang cuối. Rollback sau test; không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL

describe.skipIf(!hasDb)("phân trang đơn của tôi (database)", async () => {
  const { db } = await import("@/lib/db")
  const req = await import("@/features/requests/requests")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  it("13 đơn (7 nghỉ phép + 6 WFH, tạo xen kẽ) → trang 1: 10 đơn mới nhất xuyên bảng; trang 2: 3 đơn; trang 9 → trang 2", () =>
    inRollback(async (tx) => {
      const t = randomUUID().slice(0, 8)
      const c = await tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: "C" } })
      const at = (i: number) => new Date(Date.UTC(2026, 10, 1, 1, i)) // phút thứ i — đơn i mới hơn đơn i−1
      const day = (d: number) => new Date(Date.UTC(2026, 11, d))
      const ids: string[] = [] // theo thứ tự tạo
      for (let i = 0; i < 13; i++) {
        const row =
          i % 2 === 0
            ? await tx.leaveRequest.create({
                data: { userId: c.id, fromDate: day(i + 1), toDate: day(i + 1), leaveType: "ANNUAL", reason: "Việc nhà", createdAt: at(i) },
              })
            : await tx.wfhRequest.create({ data: { userId: c.id, fromDate: day(i + 1), toDate: day(i + 1), reason: "Chờ thợ", createdAt: at(i) } })
        ids.push(row.id)
      }
      const newest = [...ids].reverse()

      const p1 = await req.pageMyRequests(tx, c.id, 1)
      expect(p1).toMatchObject({ total: 13, page: 1, pages: 2, pageSize: 10 })
      expect(p1.items.map((r) => r.id)).toEqual(newest.slice(0, 10))
      expect(new Set(p1.items.map((r) => r.kind))).toEqual(new Set(["LEAVE", "WFH"]))

      const p2 = await req.pageMyRequests(tx, c.id, 2)
      expect(p2.items.map((r) => r.id)).toEqual(newest.slice(10))
      expect((await req.pageMyRequests(tx, c.id, 9)).page).toBe(2)
    }))
})
