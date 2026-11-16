/**
 * Test có database — FR-004 nhật ký thao tác (AC-007, AC-008). Chạy trong transaction rồi rollback.
 * Không có DATABASE_URL (CI) thì bỏ qua.
 */
import { randomBytes, randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL

describe.skipIf(!hasDb)("FR-004 nhật ký thao tác (database)", async () => {
  const { db } = await import("@/lib/db")
  const review = await import("@/features/devices/review")
  const { listAuditLogs } = await import("@/features/identity/audit")
  const { localDate } = await import("@/lib/time")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 30_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)
  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, onboardedAt: new Date() } }) // BR-035
  }

  it("AC-007 HR duyệt thiết bị của C → Admin lọc theo C thấy dòng: người duyệt, thời điểm, Chờ duyệt → Đang dùng", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const other = await newUser(tx, "Người khác")
      const d = await tx.device.create({
        data: {
          userId: c.id, label: "iPhone", credentialId: new Uint8Array(randomBytes(32)), credentialPublicKey: new Uint8Array([1]),
          signCount: BigInt(0), transports: [], backupEligible: false, backupState: false,
        },
      })
      await review.approveDevice(tx, hr, d.id)

      const today = localDate(new Date(), "Asia/Ho_Chi_Minh")
      const { items } = await listAuditLogs({ personId: c.id, from: today, to: today, page: 1 }, "Asia/Ho_Chi_Minh", tx)
      const row = items.find((i) => i.targetId === d.id)
      expect(row).toMatchObject({
        action: "device.approve",
        actor: { fullName: "HR" },
        subject: "C · iPhone",
        before: { status: "PENDING" },
        after: { status: "ACTIVE" },
      })
      expect(row!.createdAt).toBeInstanceOf(Date)

      const forOther = await listAuditLogs({ personId: other.id, page: 1 }, "Asia/Ho_Chi_Minh", tx)
      expect(forOther.items.find((i) => i.targetId === d.id)).toBeUndefined()

      const onlyUsers = await listAuditLogs({ personId: c.id, group: "user", page: 1 }, "Asia/Ho_Chi_Minh", tx)
      expect(onlyUsers.items).toHaveLength(0)
    }))
})

describe.skipIf(!hasDb)("AC-008 nhật ký không sửa / xoá được", async () => {
  const { db } = await import("@/lib/db")
  class Rollback extends Error {}
  const attempt = (fn: (tx: Tx) => Promise<unknown>) =>
    db.$transaction(async (tx) => {
      await fn(tx)
      throw new Rollback()
    })

  it.each(["update", "delete"] as const)("%s một dòng nhật ký → database từ chối, dòng giữ nguyên", async (op) => {
    await expect(
      attempt(async (tx) => {
        const log = await tx.auditLog.create({ data: { actorId: null, action: "test" } })
        if (op === "update") await tx.auditLog.update({ where: { id: log.id }, data: { reason: "sửa" } })
        else await tx.auditLog.delete({ where: { id: log.id } })
      }),
    ).rejects.toThrow(/chỉ cho phép thêm/)
  })

  it("không có server action / API sửa hay xoá nhật ký", async () => {
    const mod = await import("@/features/identity/audit")
    expect(Object.keys(mod).filter((k) => /update|delete|remove|edit/i.test(k))).toEqual([])
  })
})
