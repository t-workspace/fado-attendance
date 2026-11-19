/**
 * Test có database (database dev trong .env) — transaction đăng ký thiết bị, BR-004, UC-002 E4, ràng buộc §4.7.
 * Tự tạo người dùng thử riêng và dọn sạch sau khi chạy. Không có DATABASE_URL (CI) thì bỏ qua.
 */
import { randomBytes, randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const hasDb = !!process.env.DATABASE_URL

describe.skipIf(!hasDb)("FR-005 lưu thiết bị (database)", async () => {
  const { db } = await import("@/lib/db")
  const { saveRegisteredDevice, saveRegistrationChallenge } = await import("@/features/devices/registration")

  const tag = randomUUID().slice(0, 8)
  let userId = ""

  const credential = () => ({
    credentialId: new Uint8Array(randomBytes(32)),
    publicKey: new Uint8Array(randomBytes(77)),
    counter: 0,
    transports: ["internal"],
    backupEligible: false,
    backupState: false,
  })
  const newChallenge = async () => {
    const c = randomBytes(32).toString("base64url")
    await saveRegistrationChallenge(userId, c)
    return c
  }
  const register = (challenge: string, label = "iPhone") =>
    saveRegisteredDevice({ userId, challenge, label, credential: credential(), userAgent: "vitest" })

  beforeAll(async () => {
    const u = await db.user.create({
      data: { ssoSubject: `vitest-${tag}`, email: `vitest-${tag}@example.test`, fullName: `Vitest ${tag}` },
    })
    userId = u.id
  })

  afterAll(async () => {
    if (!userId) return
    await db.device.deleteMany({ where: { userId } })
    await db.webauthnChallenge.deleteMany({ where: { userId } })
    await db.user.delete({ where: { id: userId } })
  })

  it("AC-009 đăng ký thành công → thiết bị \"Chờ duyệt\", challenge đã dùng", async () => {
    const challenge = await newChallenge()
    const device = await register(challenge)
    expect(device.status).toBe("PENDING")
    const row = await db.webauthnChallenge.findUnique({ where: { challenge } })
    expect(row?.usedAt).not.toBeNull()
    expect(row!.expiresAt.getTime() - row!.createdAt.getTime()).toBeCloseTo(60_000, -3)
  })

  it("BR-004 gửi lại đúng challenge đã dùng → CHALLENGE_EXPIRED, không có thiết bị mới", async () => {
    const challenge = await newChallenge()
    await register(challenge)
    const before = await db.device.count({ where: { userId } })
    await expect(register(challenge)).rejects.toMatchObject({ code: "CHALLENGE_EXPIRED" })
    expect(await db.device.count({ where: { userId } })).toBe(before)
  })

  it("BR-004 challenge quá 60 giây → CHALLENGE_EXPIRED", async () => {
    const challenge = await newChallenge()
    await db.$executeRaw`UPDATE webauthn_challenges SET created_at = now() - interval '2 minutes', expires_at = now() - interval '1 minute' WHERE challenge = ${challenge}`
    await expect(register(challenge)).rejects.toMatchObject({ code: "CHALLENGE_EXPIRED" })
  })

  it("BR-004 challenge của người khác không dùng được", async () => {
    const other = await db.user.create({
      data: { ssoSubject: `vitest-${tag}-b`, email: `vitest-${tag}-b@example.test`, fullName: "Người khác" },
    })
    try {
      const c = randomBytes(32).toString("base64url")
      await saveRegistrationChallenge(other.id, c)
      await expect(register(c)).rejects.toMatchObject({ code: "CHALLENGE_EXPIRED" })
    } finally {
      await db.webauthnChallenge.deleteMany({ where: { userId: other.id } })
      await db.user.delete({ where: { id: other.id } })
    }
  })

  it("UC-002 E4 đăng ký lại khi đang chờ duyệt → thiết bị cũ \"Từ chối\" (Thay bằng thiết bị mới), chỉ một PENDING", async () => {
    const first = await register(await newChallenge(), "Máy cũ")
    const second = await register(await newChallenge(), "Máy mới")
    const old = await db.device.findUniqueOrThrow({ where: { id: first.id } })
    expect(old).toMatchObject({ status: "REJECTED", reviewNote: "Thay bằng thiết bị mới", reviewedById: null })
    expect(old.reviewedAt).not.toBeNull()
    const pending = await db.device.findMany({ where: { userId, status: "PENDING" } })
    expect(pending.map((d) => d.id)).toEqual([second.id])
  })

  it("hai người không dùng chung một điện thoại: khóa thiết bị đã gắn với người khác → DEVICE_SHARED; cùng người đăng ký lại thì được", async () => {
    const other = await db.user.create({
      data: { ssoSubject: `vitest-${tag}-c`, email: `vitest-${tag}-c@example.test`, fullName: "Người dùng chung máy" },
    })
    try {
      const key = { kty: "EC", crv: "P-256", x: randomBytes(32).toString("base64url"), y: randomBytes(32).toString("base64url") }
      const mine = await saveRegisteredDevice({ userId, challenge: await newChallenge(), label: "A", credential: credential(), userAgent: "vitest", deviceKey: key })
      expect(mine.status).toBe("PENDING")

      const c = randomBytes(32).toString("base64url")
      await saveRegistrationChallenge(other.id, c)
      await expect(
        saveRegisteredDevice({ userId: other.id, challenge: c, label: "B", credential: credential(), userAgent: "vitest", deviceKey: key }),
      ).rejects.toMatchObject({ code: "DEVICE_SHARED" })
      expect(await db.device.count({ where: { userId: other.id } })).toBe(0)

      // Cùng người, cùng trình duyệt đăng ký lại (thay máy chờ duyệt) vẫn được
      const again = await saveRegisteredDevice({ userId, challenge: await newChallenge(), label: "A2", credential: credential(), userAgent: "vitest", deviceKey: key })
      expect(again.status).toBe("PENDING")
    } finally {
      await db.device.deleteMany({ where: { userId: other.id } })
      await db.webauthnChallenge.deleteMany({ where: { userId: other.id } })
      await db.user.delete({ where: { id: other.id } })
    }
  })

  it("§4.7 database chặn hai thiết bị \"Chờ duyệt\" / tự duyệt của chính mình", async () => {
    const base = { userId, label: "x", credentialPublicKey: new Uint8Array([1]), signCount: BigInt(0), transports: [], backupEligible: false, backupState: false }
    await expect(db.device.create({ data: { ...base, credentialId: new Uint8Array(randomBytes(16)) } })).rejects.toMatchObject({
      code: "P2002",
    })
    await expect(
      db.device.create({
        data: { ...base, credentialId: new Uint8Array(randomBytes(16)), status: "ACTIVE", reviewedAt: new Date(), reviewedById: userId },
      }),
    ).rejects.toThrow(/devices_not_self_review_check/)
  })
})
