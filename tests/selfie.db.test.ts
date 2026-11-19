/**
 * Test có database + storage — M6-03, M6-04: FR-022 selfie khi chấm vào, FR-023 HR xem / tự xoá 60 ngày (BR-020).
 * Chạy với storage thật (RustFS local trong Docker — S3_* trong .env); thiếu DATABASE_URL hoặc S3_* thì bỏ qua.
 * Chấm bằng ngoại lệ thiết bị (không cần Passkey). Object tạo ra được xoá cuối mỗi test.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const hasStorage = !!(process.env.S3_ENDPOINT && process.env.S3_BUCKET_SELFIE && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY)
const TZ = "Asia/Ho_Chi_Minh"
const OFFICE_IP = "198.51.100.20"

/** JPEG tối thiểu đủ để qua kiểm tra của server (FF D8 FF … FF D9, ≥ 2 KB). */
const fakeJpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(3000).fill(0x11), 0xff, 0xd9])

describe.skipIf(!hasDb || !hasStorage)("M6-03 / M6-04 selfie (database + storage)", async () => {
  const { db } = await import("@/lib/db")
  const check = await import("@/features/attendance/check")
  const review = await import("@/features/devices/review")
  const selfie = await import("@/features/attendance/selfie")
  const storage = await import("@/lib/storage")

  class Rollback extends Error {}
  const keys: string[] = []
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db
        .$transaction(async (tx) => {
          await fn(tx)
          throw new Rollback()
        }, { timeout: 120_000, maxWait: 10_000 })
        .finally(async () => {
          for (const k of keys.splice(0)) await storage.deleteSelfieObject(k).catch(() => {})
        }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, onboardedAt: new Date() } }) // BR-035 — người đã onboarding
  }
  const ctx = (userId: string) => ({ userId, ip: OFFICE_IP, timeZone: TZ, rp: { rpID: "localhost", origin: "http://localhost:3000" }, enforceWindow: false })
  /** Văn phòng + người có ngoại lệ thiết bị (chấm không cần Passkey). */
  async function setup(tx: Tx) {
    await tx.$executeRaw`INSERT INTO office_networks (id, cidr, kind, label) VALUES (gen_random_uuid(), '198.51.100.0/24', 'ALLOW', 'vitest')`
    const hr = await newUser(tx, "HR")
    const c = await newUser(tx, "C")
    await review.grantDeviceException(tx, hr, { userId: c.id, days: 14, reason: "thử selfie" }, TZ)
    return { hr, c }
  }
  async function chamCong(tx: Tx, userId: string, kind: "IN" | "OUT", s?: { key: string; sizeBytes: number } | "missing") {
    const st = await check.startCheck(tx, ctx(userId), kind)
    if (st.mode !== "EXCEPTION") throw new Error("expected EXCEPTION")
    return check.submitCheck(tx, ctx(userId), { kind, challenge: st.challenge, idempotencyKey: randomUUID(), selfie: s })
  }

  it("AC-076 chấm vào kèm ảnh → biên nhận \"Đã lưu ảnh\", ảnh gắn với lần chấm vào, hạn 60 ngày; AC-079 HR mở được ảnh (URL 5 phút)", () =>
    inRollback(async (tx) => {
      const { c } = await setup(tx)
      const up = await selfie.uploadSelfie(selfie.decodeSelfie(Buffer.from(fakeJpeg()).toString("base64")))
      keys.push(up.key)
      const r = await chamCong(tx, c.id, "IN", up)
      expect(r.selfie).toBe("SAVED")
      const row = await tx.selfie.findUniqueOrThrow({ where: { attendanceEventId: r.eventId } })
      expect(row).toMatchObject({ objectKey: up.key, sizeBytes: up.sizeBytes, deletedAt: null })
      expect(Math.round((row.expiresAt.getTime() - row.createdAt.getTime()) / 86_400_000)).toBe(60)
      expect(up.key).toMatch(/^selfies\/\d{4}-\d{2}\/[0-9a-f-]{36}\.jpg$/) // khoá không chứa thông tin người

      const url = await selfie.selfieUrlForEvent(tx, r.eventId)
      expect(url).toContain("X-Amz-Expires=300")
      const res = await fetch(url)
      expect(res.status).toBe(200)
      expect(new Uint8Array(await res.arrayBuffer()).byteLength).toBe(up.sizeBytes)
    }))

  it("AC-077 không chụp / không cho camera → vẫn ghi lần chấm, cờ \"Thiếu selfie\", không có hộp; M12-05 (thay AC-078) chấm ra cũng lưu ảnh lên RustFS", () =>
    inRollback(async (tx) => {
      const { c } = await setup(tx)
      const r = await chamCong(tx, c.id, "IN", "missing")
      expect(r).toMatchObject({ kind: "IN", selfie: "MISSING" })
      expect(r.rewards.box).toBeNull()
      expect(await tx.attendanceEvent.findUniqueOrThrow({ where: { id: r.eventId } })).toMatchObject({ selfieMissing: true })

      // M12-05 (PO 14/11) — chấm ra kèm ảnh: ảnh lên RustFS, gắn với lần ra, HR mở được
      const up = await selfie.uploadSelfie(selfie.decodeSelfie(Buffer.from(fakeJpeg()).toString("base64")))
      keys.push(up.key)
      const out = await chamCong(tx, c.id, "OUT", up)
      expect(out).toMatchObject({ kind: "OUT", selfie: "SAVED" })
      expect(await tx.selfie.findUniqueOrThrow({ where: { attendanceEventId: out.eventId } })).toMatchObject({ objectKey: up.key })
      expect((await fetch(await selfie.selfieUrlForEvent(tx, out.eventId))).status).toBe(200)
    }))

  it("AC-080 ảnh quá 60 ngày → \"Ảnh đã hết hạn lưu\"; cron xoá object trên storage và đánh dấu deleted_at", () =>
    inRollback(async (tx) => {
      const { c } = await setup(tx)
      const up = await selfie.uploadSelfie(selfie.decodeSelfie(Buffer.from(fakeJpeg()).toString("base64")))
      keys.push(up.key)
      const r = await chamCong(tx, c.id, "IN", up)
      // Giả lập 16/01/2027: ảnh chụp 61 ngày trước
      const later = new Date(Date.now() + 61 * 86_400_000)
      await expect(selfie.selfieUrlForEvent(tx, r.eventId, later)).rejects.toMatchObject({ code: "SELFIE_EXPIRED", message: "Ảnh đã hết hạn lưu" })

      const p = await selfie.purgeSelfies(tx, later, { onlyKeys: [up.key] }) // chỉ ảnh của test — storage dùng chung với ảnh thật
      expect(p.deleted).toBeGreaterThanOrEqual(1)
      expect((await tx.selfie.findUniqueOrThrow({ where: { attendanceEventId: r.eventId } })).deletedAt).not.toBeNull()
      const url = await storage.selfieUrl(up.key)
      expect((await fetch(url)).status).toBe(404) // storage không còn ảnh
    }))

  it("server từ chối ảnh không phải JPEG / quá lớn / quá nhỏ", () => {
    const b64 = (bytes: number[]) => Buffer.from(bytes).toString("base64")
    expect(() => selfie.decodeSelfie(b64([0x89, 0x50, 0x4e, 0x47, ...new Array(3000).fill(0)]))).toThrow(/JPEG/)
    expect(() => selfie.decodeSelfie(b64([0xff, 0xd8, 0xff, 0xe0]))).toThrow(/không hợp lệ/)
    expect(() => selfie.decodeSelfie(b64([0xff, 0xd8, 0xff, ...new Array(selfie.SELFIE_MAX_BYTES).fill(0)]))).toThrow(/quá lớn/)
  })
})
