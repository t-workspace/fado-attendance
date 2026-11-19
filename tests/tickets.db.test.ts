/**
 * Test có database — Ticket đổi điểm: tạo (PENDING, giữ điểm, chưa trừ) → Solace xác nhận (CONFIRMED, trừ một lần) /
 * từ chối (REJECTED, bắt buộc lý do, trả điểm) / nhân viên huỷ (CANCELLED, chỉ khi PENDING, trả điểm). Mỗi test chạy trong
 * transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("Ticket đổi điểm (database)", async () => {
  const { db } = await import("@/lib/db")
  const { localDate } = await import("@/lib/time")
  const t = await import("@/features/solace/tickets")
  const red = await import("@/features/solace/redemptions")
  const { balanceOf } = await import("@/features/rewards/ledger")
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
    const s = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${s}`, email: `vitest-${s}@example.test`, fullName: `${name} ${s}` } })
  }
  const item = (tx: Tx, name: string, priceVnd: number, availability: "AVAILABLE" | "OUT_OF_STOCK" = "AVAILABLE") =>
    tx.solaceItem.create({ data: { name: `${name} ${randomUUID().slice(0, 6)}`, priceVnd, availability } })
  const mk = (tx: Tx, uid: string, items: { itemId: string; quantity: number }[]) =>
    t.createTicket(tx, { id: uid }, { items, idempotencyKey: randomUUID() }, today)

  async function setup(tx: Tx, points: number) {
    const hr = await newUser(tx, "HR")
    const staff = await newUser(tx, "Solace")
    const emp = await newUser(tx, "NV")
    if (points) await tx.pointTransaction.create({ data: { userId: emp.id, amount: points, source: "ADJUSTMENT", reason: "vitest", createdById: hr.id } })
    return { staff, emp }
  }

  it("tạo Ticket: PENDING, mã DD-xxxxxx, tổng điểm = Σ điểm × số lượng, giữ điểm nhưng chưa trừ", () =>
    inRollback(async (tx) => {
      const { emp } = await setup(tx, 1000)
      const a = await item(tx, "Cà phê", 20_000) // 200 điểm
      const b = await item(tx, "Bánh", 10_000) // 100 điểm
      const tk = await mk(tx, emp.id, [{ itemId: a.id, quantity: 2 }, { itemId: b.id, quantity: 1 }])
      expect(tk.status).toBe("PENDING")
      expect(tk.code).toMatch(/^DD-[A-Z0-9]{6}$/)
      expect(tk.totalPoints).toBe(500)
      expect(await balanceOf(tx, emp.id)).toBe(1000) // chưa trừ
      expect(await red.pointsOf(tx, emp.id)).toMatchObject({ balance: 1000, held: 500, available: 500 })
    }))

  it("idempotent: cùng khoá tạo một Ticket; chưa đủ điểm / món tạm hết / số lượng sai bị chặn", () =>
    inRollback(async (tx) => {
      const { emp } = await setup(tx, 300)
      const a = await item(tx, "Cà phê", 20_000)
      const out = await item(tx, "Hết", 10_000, "OUT_OF_STOCK")
      const idem = randomUUID()
      const one = await t.createTicket(tx, emp, { items: [{ itemId: a.id, quantity: 1 }], idempotencyKey: idem }, today)
      const two = await t.createTicket(tx, emp, { items: [{ itemId: a.id, quantity: 1 }], idempotencyKey: idem }, today)
      expect(two.id).toBe(one.id)
      await expect(mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])).rejects.toMatchObject({ code: "INSUFFICIENT_POINTS" }) // còn khả dụng 100
      await expect(mk(tx, emp.id, [{ itemId: out.id, quantity: 1 }])).rejects.toMatchObject({ code: "ITEM_UNAVAILABLE" })
      await expect(mk(tx, emp.id, [{ itemId: a.id, quantity: 0 }])).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      await expect(mk(tx, emp.id, [])).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
    }))

  it("Solace xác nhận: CONFIRMED, trừ điểm đúng một lần dù bấm lại, lưu người xác nhận", () =>
    inRollback(async (tx) => {
      const { staff, emp } = await setup(tx, 1000)
      const a = await item(tx, "Cà phê", 20_000)
      const tk = await mk(tx, emp.id, [{ itemId: a.id, quantity: 2 }]) // 400
      const done = await t.confirmTicket(tx, staff, tk.id)
      expect(done).toMatchObject({ status: "CONFIRMED", handledBy: expect.stringContaining("Solace") })
      expect(await balanceOf(tx, emp.id)).toBe(600)
      expect(await red.pointsOf(tx, emp.id)).toMatchObject({ balance: 600, held: 0, available: 600 })
      await expect(t.confirmTicket(tx, staff, tk.id)).rejects.toMatchObject({ code: "TICKET_ALREADY_HANDLED" })
      expect(await balanceOf(tx, emp.id)).toBe(600) // không trừ lần hai
      const tx1 = await tx.pointTransaction.findMany({ where: { ticketId: tk.id } })
      expect(tx1).toHaveLength(1)
      expect(tx1[0]).toMatchObject({ amount: -400, source: "REDEMPTION", createdById: staff.id })
    }))

  it("Solace từ chối: bắt buộc lý do, REJECTED, trả điểm giữ, không ghi sổ; sau đó không xác nhận được", () =>
    inRollback(async (tx) => {
      const { staff, emp } = await setup(tx, 1000)
      const a = await item(tx, "Cà phê", 20_000)
      const tk = await mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])
      await expect(t.rejectTicket(tx, staff, tk.id, "   ")).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      const r = await t.rejectTicket(tx, staff, tk.id, "Hết món")
      expect(r).toMatchObject({ status: "REJECTED", rejectReason: "Hết món" })
      expect(await red.pointsOf(tx, emp.id)).toMatchObject({ balance: 1000, held: 0, available: 1000 })
      await expect(t.confirmTicket(tx, staff, tk.id)).rejects.toMatchObject({ code: "TICKET_ALREADY_HANDLED" })
      await expect(t.rejectTicket(tx, staff, tk.id, "Lại")).rejects.toMatchObject({ code: "TICKET_ALREADY_HANDLED" })
      expect(await tx.pointTransaction.count({ where: { ticketId: tk.id } })).toBe(0)
    }))

  it("nhân viên huỷ: chỉ khi PENDING, trả điểm; Ticket đã xử lý / của người khác không huỷ được", () =>
    inRollback(async (tx) => {
      const { staff, emp } = await setup(tx, 1000)
      const other = await newUser(tx, "Khác")
      const a = await item(tx, "Cà phê", 20_000)
      const t1 = await mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])
      await expect(t.cancelTicket(tx, other, t1.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
      expect(await t.cancelTicket(tx, emp, t1.id)).toMatchObject({ status: "CANCELLED" })
      expect(await red.pointsOf(tx, emp.id)).toMatchObject({ held: 0, available: 1000 })
      await expect(t.confirmTicket(tx, staff, t1.id)).rejects.toMatchObject({ code: "TICKET_ALREADY_HANDLED" })
      const t2 = await mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])
      await t.confirmTicket(tx, staff, t2.id)
      await expect(t.cancelTicket(tx, emp, t2.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
      expect(await balanceOf(tx, emp.id)).toBe(800)
    }))

  it("không tự xác nhận / từ chối Ticket của chính mình (BR-001)", () =>
    inRollback(async (tx) => {
      const { emp } = await setup(tx, 1000)
      const a = await item(tx, "Cà phê", 20_000)
      const tk = await mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])
      await expect(t.confirmTicket(tx, emp, tk.id)).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await expect(t.rejectTicket(tx, emp, tk.id, "x")).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
    }))

  it("điểm đang giữ chặn Ticket thứ hai vượt khả dụng; danh sách + đếm + tìm theo mã", () =>
    inRollback(async (tx) => {
      const { emp } = await setup(tx, 500)
      const a = await item(tx, "Cà phê", 20_000) // 200
      const t1 = await mk(tx, emp.id, [{ itemId: a.id, quantity: 2 }]) // 400
      await expect(mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])).rejects.toMatchObject({ code: "INSUFFICIENT_POINTS" })
      const found = await t.listTickets(tx, { status: "PENDING", q: t1.code.toLowerCase() })
      expect(found.items.map((x) => x.id)).toContain(t1.id)
      expect((await t.ticketCounts(tx)).PENDING).toBeGreaterThanOrEqual(1)
      expect((await t.myTickets(tx, emp.id)).total).toBe(1)
    }))

  it("DB chặn trừ điểm hai lần cho một Ticket (unique ticket_id)", () =>
    inRollback(async (tx) => {
      const { staff, emp } = await setup(tx, 1000)
      const a = await item(tx, "Cà phê", 20_000)
      const tk = await mk(tx, emp.id, [{ itemId: a.id, quantity: 1 }])
      await t.confirmTicket(tx, staff, tk.id)
      await expect(
        tx.pointTransaction.create({ data: { userId: emp.id, amount: -200, source: "REDEMPTION", ticketId: tk.id } }),
      ).rejects.toThrow()
    }))
})
