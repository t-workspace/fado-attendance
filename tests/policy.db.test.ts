/**
 * Test có database — M6-01 FR-024 nội quy & điều khoản dữ liệu (BR-021, AC-081, AC-082). Mỗi test chạy trong transaction
 * rồi rollback; "hôm nay" truyền vào. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TODAY = "2026-11-20"

describe.skipIf(!hasDb)("M6-01 nội quy & điều khoản (database)", async () => {
  const { db } = await import("@/lib/db")
  const policy = await import("@/features/policy/policy")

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
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name } })
  }

  it("AC-081 / AC-082 có nội quy hiệu lực, C chưa đồng ý → chặn POLICY_NOT_ACCEPTED; bấm đồng ý → lưu thời điểm, hết chặn", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const c = await newUser(tx, "C")
      const v = await policy.publishPolicy(tx, admin, { contentMd: "# Nội quy\n\n- Chấm bằng máy của mình", effectiveFrom: TODAY }, TODAY)
      expect(v.version).toBeGreaterThanOrEqual(1)

      expect(await policy.policyStatus(tx, c.id, TODAY)).toMatchObject({ policy: { id: v.id }, acceptedAt: null, required: true })
      await expect(policy.assertPolicyAccepted(tx, c.id, TODAY)).rejects.toMatchObject({
        code: "POLICY_NOT_ACCEPTED", message: policy.MSG_POLICY_NOT_ACCEPTED,
      })

      const r = await policy.acceptPolicy(tx, c, { policyVersionId: v.id }, TODAY)
      expect(r.acceptedAt).toBeInstanceOf(Date)
      expect(await policy.policyStatus(tx, c.id, TODAY)).toMatchObject({ required: false })
      await expect(policy.assertPolicyAccepted(tx, c.id, TODAY)).resolves.toBeUndefined()

      // Bấm lại: không ghi thêm, trả thời điểm cũ; nhật ký 1 dòng
      const again = await policy.acceptPolicy(tx, c, { policyVersionId: v.id }, TODAY)
      expect(again.acceptedAt.getTime()).toBe(r.acceptedAt.getTime())
      expect(await tx.policyAcceptance.count({ where: { userId: c.id } })).toBe(1)
      expect(await tx.auditLog.count({ where: { actorId: c.id, action: "policy.accept" } })).toBe(1)
      expect(await tx.auditLog.count({ where: { actorId: admin.id, action: "policy_version.create" } })).toBe(1)
    }))

  it("BR-021 phiên bản mới có hiệu lực → người đã đồng ý bản cũ phải đồng ý lại; bản hẹn ngày chưa chặn", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      const c = await newUser(tx, "C")
      const v1 = await policy.publishPolicy(tx, admin, { contentMd: "Bản 1", effectiveFrom: TODAY }, TODAY)
      await policy.acceptPolicy(tx, c, { policyVersionId: v1.id }, TODAY)

      const v2 = await policy.publishPolicy(tx, admin, { contentMd: "Bản 2", effectiveFrom: "2026-11-23" }, TODAY)
      expect(v2.version).toBe(v1.version + 1)
      expect((await policy.policyStatus(tx, c.id, "2026-11-22")).required).toBe(false) // bản 2 chưa hiệu lực
      expect(await policy.policyStatus(tx, c.id, "2026-11-23")).toMatchObject({ policy: { id: v2.id }, required: true })
      // Đồng ý nhầm bản cũ khi bản mới đã hiệu lực → báo tải lại
      await expect(policy.acceptPolicy(tx, c, { policyVersionId: v1.id }, "2026-11-23")).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("Admin ban hành: nội dung trống / ngày hiệu lực trong quá khứ → VALIDATION_ERROR; bản đã ban hành không sửa được", () =>
    inRollback(async (tx) => {
      const admin = await newUser(tx, "Admin")
      await expect(policy.publishPolicy(tx, admin, { contentMd: "   ", effectiveFrom: TODAY }, TODAY)).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      await expect(policy.publishPolicy(tx, admin, { contentMd: "Nội quy", effectiveFrom: "2026-11-19" }, TODAY)).rejects.toMatchObject({
        code: "VALIDATION_ERROR", message: "Ngày hiệu lực phải từ hôm nay trở đi",
      })
      const v = await policy.publishPolicy(tx, admin, { contentMd: "Nội quy", effectiveFrom: TODAY }, TODAY)
      await tx.$executeRawUnsafe("SAVEPOINT vitest_sp")
      await expect(tx.policyVersion.update({ where: { id: v.id }, data: { contentMd: "Sửa lén" } })).rejects.toThrow()
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT vitest_sp")
    }))
})
