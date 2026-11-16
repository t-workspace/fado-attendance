/**
 * Test có database (database dev trong .env) — FR-006 duyệt / từ chối / thu hồi, FR-007 ngoại lệ thiết bị, nhật ký (ADR-014).
 * Mỗi test chạy trong một transaction rồi rollback → không để lại dữ liệu (audit_logs chỉ thêm, không xoá được).
 * Không có DATABASE_URL (CI) thì bỏ qua.
 */
import { randomBytes, randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("FR-006, FR-007 HR duyệt thiết bị & ngoại lệ (database)", async () => {
  const { db } = await import("@/lib/db")
  const review = await import("@/features/devices/review")
  const { writeAudit } = await import("@/lib/audit")

  class Rollback extends Error {}
  /** Chạy fn trong transaction rồi rollback. */
  async function inRollback(fn: (tx: Tx) => Promise<void>) {
    await expect(
      db.$transaction(
        async (tx) => {
          await fn(tx)
          throw new Rollback()
        },
        { timeout: 30_000, maxWait: 10_000 },
      ),
    ).rejects.toBeInstanceOf(Rollback)
  }

  const newUser = (tx: Tx, name: string) => {
    const tag = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${tag}`, email: `vitest-${tag}@example.test`, fullName: name, onboardedAt: new Date() } }) // BR-035 — người đã onboarding
  }
  const newDevice = (tx: Tx, userId: string, status: "PENDING" | "ACTIVE" = "PENDING", reviewerId?: string) =>
    tx.device.create({
      data: {
        userId, label: "iPhone", status,
        credentialId: new Uint8Array(randomBytes(32)), credentialPublicKey: new Uint8Array(randomBytes(77)),
        signCount: BigInt(0), transports: ["internal"], backupEligible: false, backupState: false,
        ...(status === "ACTIVE" ? { reviewedAt: new Date(), reviewedById: reviewerId } : {}),
      },
    })

  it("AC-011 HR duyệt thiết bị \"Chờ duyệt\" của người khác → \"Đang dùng\", ghi nhật ký", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const d = await newDevice(tx, c.id)
      await expect(review.approveDevice(tx, hr, d.id)).resolves.toMatchObject({ status: "ACTIVE", revokedIds: [] })
      const after = await tx.device.findUniqueOrThrow({ where: { id: d.id } })
      expect(after).toMatchObject({ status: "ACTIVE", reviewedById: hr.id })
      const logs = await tx.auditLog.findMany({ where: { targetId: d.id } })
      expect(logs.map((l) => l.action)).toEqual(["device.approve"])
    }))

  it("AC-012 / BR-002 C có máy A đang dùng, HR duyệt máy B → máy A \"Đã thu hồi\"", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const a = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const b = await newDevice(tx, c.id)
      const r = await review.approveDevice(tx, hr, b.id)
      expect(r.revokedIds).toEqual([a.id])
      const [ra, rb] = await Promise.all([
        tx.device.findUniqueOrThrow({ where: { id: a.id } }),
        tx.device.findUniqueOrThrow({ where: { id: b.id } }),
      ])
      expect(ra).toMatchObject({ status: "REVOKED", reviewNote: "Thay bằng thiết bị mới" })
      expect(rb.status).toBe("ACTIVE")
      expect(await tx.device.count({ where: { userId: c.id, status: "ACTIVE" } })).toBe(1)
    }))

  it("AC-013 / BR-001 Thuận (HR) duyệt thiết bị của mình → bị chặn, thiết bị giữ \"Chờ duyệt\"", () =>
    inRollback(async (tx) => {
      const thuan = await newUser(tx, "Thuận")
      const d = await newDevice(tx, thuan.id)
      await expect(review.approveDevice(tx, thuan, d.id)).rejects.toMatchObject({
        code: "SELF_ACTION_FORBIDDEN",
        message: "Không được tự duyệt cho chính mình",
      })
      expect((await tx.device.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("PENDING")
      // Action ghi lần thử sau khi rollback (review-actions.ts) — kiểm bản ghi ghi được
      await writeAudit(tx, { actorId: thuan.id, action: "device.approve.denied", targetType: "device", targetId: d.id })
      expect(await tx.auditLog.count({ where: { targetId: d.id, action: "device.approve.denied" } })).toBe(1)
    }))

  it("BR-001 cũng chặn tự từ chối, tự thu hồi, tự bật / thu hồi ngoại lệ", () =>
    inRollback(async (tx) => {
      const me = await newUser(tx, "HR")
      const p = await newDevice(tx, me.id)
      await expect(review.rejectDevice(tx, me, p.id, "x")).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await expect(review.grantDeviceException(tx, me, { userId: me.id, days: 3, reason: "x" }, TZ)).rejects.toMatchObject({
        code: "SELF_ACTION_FORBIDDEN",
      })
    }))

  it("UC-002 A1 từ chối bắt buộc lý do; thiết bị đã xử lý thì không duyệt lại được", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const d = await newDevice(tx, c.id)
      await expect(review.rejectDevice(tx, hr, d.id, "   ")).rejects.toMatchObject({ code: "REASON_REQUIRED" })
      await review.rejectDevice(tx, hr, d.id, "Máy không phải của nhân viên")
      expect(await tx.device.findUniqueOrThrow({ where: { id: d.id } })).toMatchObject({
        status: "REJECTED",
        reviewNote: "Máy không phải của nhân viên",
      })
      await expect(review.approveDevice(tx, hr, d.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("UC-002 A2 thu hồi thiết bị đang dùng; thiết bị chờ duyệt thì không thu hồi được", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const a = await newDevice(tx, c.id, "ACTIVE", hr.id)
      await review.revokeDevice(tx, hr, a.id, "Mất máy")
      expect(await tx.device.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ status: "REVOKED", reviewNote: "Mất máy" })
      const p = await newDevice(tx, c.id)
      await expect(review.revokeDevice(tx, hr, p.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("AC-014 / BR-018 HR bật ngoại lệ 14 ngày cho D → đang hiệu lực, hết hạn 00:00 ngày thứ 14 (giờ VN)", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const dUser = await newUser(tx, "D")
      const r = await review.grantDeviceException(tx, hr, { userId: dUser.id, days: 14, reason: "Android 8" }, TZ)
      const active = await review.findActiveDeviceException(tx, dUser.id)
      expect(active?.id).toBe(r.id)
      // Hết hạn đúng nửa đêm giờ VN, ≤ 14 ngày kể từ lúc bật
      const vnTime = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(r.validTo)
      expect(vnTime).toBe("00:00")
      const span = r.validTo.getTime() - r.validFrom.getTime()
      expect(span).toBeGreaterThan(13 * 86_400_000)
      expect(span).toBeLessThanOrEqual(14 * 86_400_000)
      expect(await tx.auditLog.count({ where: { targetId: r.id, action: "device_exception.grant" } })).toBe(1)
    }))

  it("AC-015 / BR-018 ngoại lệ đã hết hạn → không còn hiệu lực (chấm bị từ chối ở M2-02)", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const dUser = await newUser(tx, "D")
      await tx.$executeRaw`
        INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
        VALUES (gen_random_uuid(), ${dUser.id}::uuid, ${hr.id}::uuid, now() - interval '15 days', now() - interval '1 day', 'cũ')`
      expect(await review.findActiveDeviceException(tx, dUser.id)).toBeNull()
    }))

  it("A-43 gia hạn: bật lại khi đang có ngoại lệ → cái cũ thu hồi, chỉ một cái hiệu lực", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const dUser = await newUser(tx, "D")
      const first = await review.grantDeviceException(tx, hr, { userId: dUser.id, days: 3, reason: "lần 1" }, TZ)
      const second = await review.grantDeviceException(tx, hr, { userId: dUser.id, days: 14, reason: "gia hạn" }, TZ)
      expect(second.replacedIds).toEqual([first.id])
      expect((await review.findActiveDeviceException(tx, dUser.id))?.id).toBe(second.id)
      const old = await tx.deviceException.findUniqueOrThrow({ where: { id: first.id } })
      expect(old.revokedById).toBe(hr.id)
    }))

  it("API-012 chặn quá 14 ngày, thiếu lý do; API-013 thu hồi ngoại lệ", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const dUser = await newUser(tx, "D")
      await expect(review.grantDeviceException(tx, hr, { userId: dUser.id, days: 15, reason: "x" }, TZ)).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      })
      await expect(review.grantDeviceException(tx, hr, { userId: dUser.id, days: 3, reason: " " }, TZ)).rejects.toMatchObject({
        code: "REASON_REQUIRED",
      })
      const g = await review.grantDeviceException(tx, hr, { userId: dUser.id, days: 3, reason: "x" }, TZ)
      await review.revokeDeviceException(tx, hr, g.id)
      expect(await review.findActiveDeviceException(tx, dUser.id)).toBeNull()
      await expect(review.revokeDeviceException(tx, hr, g.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))
})

describe.skipIf(!hasDb)("§4.7 ràng buộc database (mỗi case một transaction vì lỗi SQL hủy transaction)", async () => {
  const { db } = await import("@/lib/db")
  class Rollback extends Error {}
  const attempt = (fn: (tx: Tx) => Promise<unknown>) =>
    db.$transaction(async (tx) => {
      await fn(tx)
      throw new Rollback()
    })
  const users = async (tx: Tx) => {
    const t = randomUUID().slice(0, 8)
    const a = await tx.user.create({ data: { ssoSubject: `vitest-${t}-a`, email: `vitest-${t}-a@example.test`, fullName: "A", onboardedAt: new Date() } })
    const b = await tx.user.create({ data: { ssoSubject: `vitest-${t}-b`, email: `vitest-${t}-b@example.test`, fullName: "B", onboardedAt: new Date() } })
    return { a, b }
  }

  it("ADR-014 audit_logs không sửa / xoá được", async () => {
    await expect(
      attempt(async (tx) => {
        const { a } = await users(tx)
        const log = await tx.auditLog.create({ data: { actorId: a.id, action: "test" } })
        await tx.auditLog.update({ where: { id: log.id }, data: { action: "sửa" } })
      }),
    ).rejects.toThrow(/chỉ cho phép thêm/)
    await expect(
      attempt(async (tx) => {
        const { a } = await users(tx)
        const log = await tx.auditLog.create({ data: { actorId: a.id, action: "test" } })
        await tx.auditLog.delete({ where: { id: log.id } })
      }),
    ).rejects.toThrow(/chỉ cho phép thêm/)
  })

  it("BR-018 database chặn ngoại lệ dài hơn 14 ngày", async () => {
    await expect(
      attempt(async (tx) => {
        const { a, b } = await users(tx)
        await tx.$executeRaw`INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
          VALUES (gen_random_uuid(), ${a.id}::uuid, ${b.id}::uuid, now(), now() + interval '15 days', 'x')`
      }),
    ).rejects.toThrow(/device_exceptions_range_check/)
  })

  it("database chặn hai ngoại lệ chồng thời gian cho cùng một người", async () => {
    await expect(
      attempt(async (tx) => {
        const { a, b } = await users(tx)
        for (let i = 0; i < 2; i++) {
          await tx.$executeRaw`INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
            VALUES (gen_random_uuid(), ${a.id}::uuid, ${b.id}::uuid, now(), now() + interval '3 days', 'x')`
        }
      }),
    ).rejects.toThrow(/device_exceptions_no_overlap/)
  })

  it("BR-002 database chặn hai thiết bị \"Đang dùng\" của một người", async () => {
    await expect(
      attempt(async (tx) => {
        const { a, b } = await users(tx)
        for (let i = 0; i < 2; i++) {
          await tx.device.create({
            data: {
              userId: a.id, label: "x", status: "ACTIVE", reviewedAt: new Date(), reviewedById: b.id,
              credentialId: new Uint8Array(randomBytes(16)), credentialPublicKey: new Uint8Array([1]),
              signCount: BigInt(0), transports: [], backupEligible: false, backupState: false,
            },
          })
        }
      }),
    ).rejects.toMatchObject({ code: "P2002" })
  })
})
