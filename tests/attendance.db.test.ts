/**
 * Test có database — FR-008 chấm vào, FR-009 chấm ra, FR-010 IP văn phòng (+ các vế chấm của AC-011, AC-012, AC-014, AC-015).
 * Ký Passkey bằng authenticator giả lập (ES256). Mỗi test chạy trong transaction rồi rollback. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"
import { softAssertion, softCredential, type SoftCredential } from "./helpers/soft-authenticator"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"
const rp = { rpID: "localhost", origin: "http://localhost:3000" }
const OFFICE_IP = "198.51.100.20"
const VPN_IP = "198.51.100.200"
const MOBILE_IP = "100.64.1.2"

describe.skipIf(!hasDb)("FR-008 / FR-009 / FR-010 chấm vào, chấm ra (database)", async () => {
  const { db } = await import("@/lib/db")
  const check = await import("@/features/attendance/check")
  const review = await import("@/features/devices/review")
  const { matchNetwork, normalizeCidr } = await import("@/features/attendance/networks")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 60_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  /** Văn phòng 198.51.100.0/24 + 2001:db8:1::/48; IP VPN công ty bị chặn (BR-005). */
  async function setupNetworks(tx: Tx) {
    await tx.$executeRaw`INSERT INTO office_networks (id, cidr, kind, label) VALUES
      (gen_random_uuid(), '198.51.100.0/24', 'ALLOW', 'vitest văn phòng'),
      (gen_random_uuid(), '2001:db8:1::/48', 'ALLOW', 'vitest IPv6'),
      (gen_random_uuid(), '198.51.100.200/32', 'BLOCK', 'vitest VPN')`
  }
  const newUser = (tx: Tx, name: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: name, onboardedAt: new Date() } }) // BR-035 — người đã onboarding
  }
  async function newDevice(tx: Tx, userId: string, status: "PENDING" | "ACTIVE" | "REVOKED", reviewerId?: string) {
    const cred = softCredential()
    const d = await tx.device.create({
      data: {
        userId, label: "iPhone", status, credentialId: cred.credentialId, credentialPublicKey: cred.cosePublicKey,
        signCount: BigInt(0), transports: ["internal"], backupEligible: false, backupState: false,
        ...(status !== "PENDING" ? { reviewedAt: new Date(), reviewedById: reviewerId } : {}),
      },
    })
    return { device: d, cred }
  }
  const ctx = (userId: string, ip: string | null = OFFICE_IP) => ({ userId, ip, timeZone: TZ, rp, enforceWindow: false })

  /** Toàn bộ luồng chấm bằng Passkey: API-015 → ký → API-016. */
  async function passkeyCheck(tx: Tx, userId: string, cred: SoftCredential, kind: "IN" | "OUT", opts: { ip?: string; counter?: number } = {}) {
    const s = await check.startCheck(tx, ctx(userId, opts.ip), kind)
    if (s.mode !== "PASSKEY") throw new Error("expected PASSKEY")
    const assertion = softAssertion(cred, { ...rp, challenge: s.options.challenge, counter: opts.counter })
    const receipt = await check.submitCheck(tx, ctx(userId, opts.ip), { kind, assertion, idempotencyKey: randomUUID() })
    return { receipt, assertion, options: s.options }
  }

  it("AC-016 thiết bị đã duyệt + Wi-Fi văn phòng → chấm vào thành công, ghi giờ thật và IP", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const { receipt } = await passkeyCheck(tx, c.id, cred, "IN")
      expect(receipt).toMatchObject({ kind: "IN", source: "PASSKEY" })
      expect(receipt.time).toMatch(/^\d{2}:\d{2}$/)
      const ev = await tx.attendanceEvent.findUniqueOrThrow({ where: { id: receipt.eventId } })
      expect(ev).toMatchObject({ kind: "IN", source: "PASSKEY", ip: OFFICE_IP, createdById: c.id })
      const [row] = await tx.$queryRaw<{ today: Date }[]>`SELECT (now() AT TIME ZONE ${TZ})::date AS today`
      expect(ev.workDate?.toISOString().slice(0, 10)).toBe(row!.today.toISOString().slice(0, 10))
    }))

  it("AC-011 (vế chấm) HR duyệt thiết bị của C → C chấm vào được", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { device, cred } = await newDevice(tx, c.id, "PENDING")
      await expect(check.startCheck(tx, ctx(c.id), "IN")).rejects.toMatchObject({ code: "DEVICE_PENDING" })
      await review.approveDevice(tx, hr, device.id)
      await expect(passkeyCheck(tx, c.id, cred, "IN")).resolves.toBeTruthy()
    }))

  it("AC-017 thiết bị \"Chờ duyệt\" → \"Thiết bị đang chờ HR duyệt\", không ghi", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const c = await newUser(tx, "C")
      await newDevice(tx, c.id, "PENDING")
      await expect(check.startCheck(tx, ctx(c.id), "IN")).rejects.toMatchObject({
        code: "DEVICE_PENDING",
        message: "Thiết bị đang chờ HR duyệt",
      })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(0)
    }))

  it("AC-018 gửi lại đúng chữ ký đã dùng → \"Xác thực thất bại\", không có bản ghi mới", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      // iPhone luôn gửi bộ đếm 0 → chặn bằng challenge một lần (BR-004)
      const { assertion } = await passkeyCheck(tx, c.id, cred, "IN")
      await expect(check.submitCheck(tx, ctx(c.id), { kind: "IN", assertion, idempotencyKey: randomUUID() })).rejects.toMatchObject({
        message: "Xác thực thất bại, vui lòng thử lại",
      })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(1)
    }))

  it("AC-018 bộ đếm chữ ký không tăng (authenticator có bộ đếm) → từ chối", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      await passkeyCheck(tx, c.id, cred, "IN", { counter: 5 })
      await expect(passkeyCheck(tx, c.id, cred, "OUT", { counter: 5 })).rejects.toMatchObject({ code: "PASSKEY_VERIFY_FAILED" })
    }))

  it("UC-003 E5 bấm lặp cùng idempotencyKey → trả kết quả cũ, không ghi thêm", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const s = await check.startCheck(tx, ctx(c.id), "IN")
      if (s.mode !== "PASSKEY") throw new Error()
      const input = { kind: "IN" as const, assertion: softAssertion(cred, { ...rp, challenge: s.options.challenge }), idempotencyKey: randomUUID() }
      const first = await check.submitCheck(tx, ctx(c.id), input)
      const again = await check.submitCheck(tx, ctx(c.id), input)
      expect(again).toMatchObject({ eventId: first.eventId, replay: true })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(1)
    }))

  it("AC-019 đã chấm vào → bấm Chấm vào lần 2 báo \"Bạn đã chấm vào lúc hh:mm\", không ghi", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const { receipt } = await passkeyCheck(tx, c.id, cred, "IN")
      await expect(check.startCheck(tx, ctx(c.id), "IN")).rejects.toMatchObject({
        code: "ALREADY_CHECKED_IN",
        message: `Bạn đã chấm vào lúc ${receipt.time}`,
      })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(1)
    }))

  it("AC-020 / AC-022 chấm ra → giờ ra, giờ làm theo BR-007; M12-04 (BR-006 sửa 14/11) chấm ra lần 2 bị chặn", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { device, cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      // Vào 08:21 hôm nay (giờ VN)
      await tx.$executeRaw`
        INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, device_id, created_by_id)
        VALUES (gen_random_uuid(), ${c.id}::uuid, 'IN',
          ((now() AT TIME ZONE ${TZ})::date + time '08:21') AT TIME ZONE ${TZ}, 'PASSKEY', ${device.id}::uuid, ${c.id}::uuid)`
      const out1 = (await passkeyCheck(tx, c.id, cred, "OUT")).receipt
      expect(out1).toMatchObject({ kind: "OUT", inTime: "08:21" })
      expect(typeof out1.workMinutes).toBe("number")
      await expect(check.startCheck(tx, ctx(c.id), "OUT")).rejects.toMatchObject({
        code: "ALREADY_CHECKED_OUT",
        message: `Bạn đã chấm ra lúc ${out1.time} — chấm nhầm thì tạo đơn bù công`,
      })
      const status = await check.getTodayStatus(tx as never, c.id, TZ)
      expect(status).toMatchObject({ outTime: out1.time, checkedOut: true })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id, kind: "OUT" } })).toBe(1)
      // Database cũng chặn lần ra thứ hai còn hiệu lực (unique một phần)
      await expect(tx.$executeRaw`
        INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, device_id, created_by_id)
        VALUES (gen_random_uuid(), ${c.id}::uuid, 'OUT', now(), 'PASSKEY', ${device.id}::uuid, ${c.id}::uuid)`).rejects.toThrow(/one_out_per_day/)
    }))

  it("AC-021 chưa chấm vào → Chấm ra báo \"Bạn chưa chấm vào hôm nay — tạo đơn bù công\"", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await newDevice(tx, c.id, "ACTIVE", hr.id)
      await expect(check.startCheck(tx, ctx(c.id), "OUT")).rejects.toMatchObject({
        code: "NOT_CHECKED_IN",
        message: "Bạn chưa chấm vào hôm nay — tạo đơn bù công",
      })
    }))

  it("AC-023 dùng 4G (IP ngoài danh sách) → \"Bạn chưa kết nối Wi-Fi Fado\", không ghi", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await newDevice(tx, c.id, "ACTIVE", hr.id)
      await expect(check.startCheck(tx, ctx(c.id, MOBILE_IP), "IN")).rejects.toMatchObject({ code: "NOT_OFFICE_NETWORK" })
      await expect(check.startCheck(tx, ctx(c.id, null), "IN")).rejects.toMatchObject({ code: "NOT_OFFICE_NETWORK" })
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(0)
    }))

  it("BR-033 sửa 16/11: WFH / công tác / nghỉ phép cả ngày đã duyệt → không chấm (REQUEST_DAY); WFH một buổi → buổi kia chấm ở văn phòng, 4G vẫn chặn", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const [row] = await tx.$queryRaw<{ today: Date; minute: number }[]>`
        SELECT (now() AT TIME ZONE ${TZ})::date AS today,
               (EXTRACT(HOUR FROM now() AT TIME ZONE ${TZ}) * 60 + EXTRACT(MINUTE FROM now() AT TIME ZONE ${TZ}))::int AS minute`
      const today = row!.today
      const other = row!.minute < 12 * 60 ? "PM" : "AM"
      const wfh = (part: "FULL" | "AM" | "PM", status: "PENDING" | "APPROVED") =>
        tx.wfhRequest.create({
          data: {
            userId: c.id, fromDate: today, toDate: today, part, reason: "Ở nhà", status,
            ...(status === "APPROVED" ? { reviewedById: hr.id, reviewedAt: new Date() } : {}),
          },
        })
      const pending = await wfh("FULL", "PENDING")
      await expect(check.startCheck(tx, ctx(c.id, MOBILE_IP), "IN")).rejects.toMatchObject({ code: "NOT_OFFICE_NETWORK" })
      await tx.wfhRequest.update({ where: { id: pending.id }, data: { status: "CANCELLED" } })
      // WFH buổi kia: buổi hiện tại vẫn phải ở Wi-Fi văn phòng (không còn ngoại lệ 4G)
      const half = await wfh(other, "APPROVED")
      await expect(check.startCheck(tx, ctx(c.id, MOBILE_IP), "IN")).rejects.toMatchObject({ code: "NOT_OFFICE_NETWORK" })
      await tx.wfhRequest.update({ where: { id: half.id }, data: { status: "CANCELLED" } })
      await wfh("FULL", "APPROVED")
      await expect(check.startCheck(tx, ctx(c.id, OFFICE_IP), "IN")).rejects.toMatchObject({ code: "REQUEST_DAY" })
      await expect(passkeyCheck(tx, c.id, cred, "IN", { ip: OFFICE_IP })).rejects.toMatchObject({ code: "REQUEST_DAY" })
      const status = await check.getTodayStatus(tx as never, c.id, TZ)
      expect(status).toMatchObject({ wfh: "FULL", requestDay: "làm việc tại nhà" })
      expect(status.day.status === "WFH" || !status.day.workday).toBe(true)
    }))

  it("AC-024 IP của VPN công ty nằm trong danh sách chặn → từ chối như AC-023", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      expect(await matchNetwork(tx, VPN_IP)).toBe("BLOCK")
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await newDevice(tx, c.id, "ACTIVE", hr.id)
      await expect(check.startCheck(tx, ctx(c.id, VPN_IP), "IN")).rejects.toMatchObject({ code: "NOT_OFFICE_NETWORK" })
    }))

  it("BR-005 đổi mạng giữa lúc bắt đầu và lúc gửi → API-016 kiểm lại IP, từ chối", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const s = await check.startCheck(tx, ctx(c.id), "IN")
      if (s.mode !== "PASSKEY") throw new Error()
      const assertion = softAssertion(cred, { ...rp, challenge: s.options.challenge })
      await expect(check.submitCheck(tx, ctx(c.id, MOBILE_IP), { kind: "IN", assertion, idempotencyKey: randomUUID() })).rejects.toMatchObject({
        code: "NOT_OFFICE_NETWORK",
      })
    }))

  it("AC-026 Admin thêm dải IPv6 văn phòng → chấm từ IPv6 trong dải hợp lệ", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      expect(await matchNetwork(tx, "2001:db8:1:42::7")).toBe("ALLOW")
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      await expect(passkeyCheck(tx, c.id, cred, "IN", { ip: "2001:db8:1:42::7" })).resolves.toBeTruthy()
    }))

  it("AC-012 (vế chấm) C đổi máy A → B; chấm bằng máy A → \"Thiết bị đã bị thu hồi\"", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const a = await newDevice(tx, c.id, "ACTIVE", hr.id)
      const b = await newDevice(tx, c.id, "PENDING")
      await review.approveDevice(tx, hr, b.device.id)
      const s = await check.startCheck(tx, ctx(c.id), "IN")
      if (s.mode !== "PASSKEY") throw new Error()
      expect(s.options.allowCredentials?.length).toBe(2) // máy cũ vẫn ký được để nhận đúng lý do
      const assertion = softAssertion(a.cred, { ...rp, challenge: s.options.challenge })
      await expect(check.submitCheck(tx, ctx(c.id), { kind: "IN", assertion, idempotencyKey: randomUUID() })).rejects.toMatchObject({
        code: "DEVICE_REVOKED",
        message: "Thiết bị đã bị thu hồi",
      })
    }))

  it("AC-014 (vế chấm) D có ngoại lệ thiết bị → chấm vào không cần ký, gắn nguồn \"Ngoại lệ thiết bị\"", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const d = await newUser(tx, "D")
      await review.grantDeviceException(tx, hr, { userId: d.id, days: 14, reason: "Android 8" }, TZ)
      const s = await check.startCheck(tx, ctx(d.id), "IN")
      expect(s.mode).toBe("EXCEPTION")
      if (s.mode !== "EXCEPTION") throw new Error()
      const r = await check.submitCheck(tx, ctx(d.id), { kind: "IN", challenge: s.challenge, idempotencyKey: randomUUID() })
      expect(r.source).toBe("DEVICE_EXCEPTION")
      expect(await tx.attendanceEvent.findUniqueOrThrow({ where: { id: r.eventId } })).toMatchObject({ source: "DEVICE_EXCEPTION", deviceId: null })
    }))

  it("AC-015 (vế chấm) ngoại lệ đã hết hạn → từ chối, yêu cầu đăng ký thiết bị hoặc liên hệ HR", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const d = await newUser(tx, "D")
      await tx.$executeRaw`
        INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
        VALUES (gen_random_uuid(), ${d.id}::uuid, ${hr.id}::uuid, now() - interval '15 days', now() - interval '1 day', 'cũ')`
      await expect(check.startCheck(tx, ctx(d.id), "IN")).rejects.toMatchObject({
        code: "DEVICE_EXCEPTION_EXPIRED",
        message: "Ngoại lệ thiết bị đã hết hạn — đăng ký thiết bị hoặc liên hệ HR",
      })
    }))

  it("chưa có thiết bị → \"Thiết bị chưa đăng ký\"; Passkey của người khác → không nhận", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const other = await newUser(tx, "Người khác")
      await expect(check.startCheck(tx, ctx(c.id), "IN")).rejects.toMatchObject({ code: "DEVICE_NOT_REGISTERED" })
      await newDevice(tx, c.id, "ACTIVE", hr.id)
      const o = await newDevice(tx, other.id, "ACTIVE", hr.id)
      const s = await check.startCheck(tx, ctx(c.id), "IN")
      if (s.mode !== "PASSKEY") throw new Error()
      const assertion = softAssertion(o.cred, { ...rp, challenge: s.options.challenge })
      await expect(check.submitCheck(tx, ctx(c.id), { kind: "IN", assertion, idempotencyKey: randomUUID() })).rejects.toMatchObject({
        code: "DEVICE_NOT_REGISTERED",
      })
    }))

  it("SCR-002 trạng thái thiết bị khớp lỗi của API-015 (thay nút Chấm bằng thẻ hướng dẫn); có máy đang dùng → trả tên máy", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const status = async (id: string) => (await check.getTodayStatus(tx as never, id, TZ)).device
      const startCode = (id: string) => check.startCheck(tx, ctx(id), "IN").then(() => "OK", (e: { code: string }) => e.code)

      const none = await newUser(tx, "Chưa có máy")
      expect([await status(none.id), await startCode(none.id)]).toEqual(["NONE", "DEVICE_NOT_REGISTERED"])

      const pending = await newUser(tx, "Chờ duyệt")
      await newDevice(tx, pending.id, "PENDING")
      expect([await status(pending.id), await startCode(pending.id)]).toEqual(["PENDING", "DEVICE_PENDING"])

      const revoked = await newUser(tx, "Thu hồi")
      await newDevice(tx, revoked.id, "REVOKED", hr.id)
      expect([await status(revoked.id), await startCode(revoked.id)]).toEqual(["REVOKED", "DEVICE_REVOKED"])

      const expired = await newUser(tx, "Ngoại lệ hết hạn")
      await tx.$executeRaw`
        INSERT INTO device_exceptions (id, user_id, granted_by_id, valid_from, valid_to, reason)
        VALUES (gen_random_uuid(), ${expired.id}::uuid, ${hr.id}::uuid, now() - interval '15 days', now() - interval '1 day', 'cũ')`
      expect([await status(expired.id), await startCode(expired.id)]).toEqual(["EXCEPTION_EXPIRED", "DEVICE_EXCEPTION_EXPIRED"])

      // Đổi máy: máy cũ đang dùng + máy mới chờ duyệt → vẫn chấm bằng Passkey; SCR-002 có tên cả hai cho popup
      const active = await newUser(tx, "Đang dùng")
      await newDevice(tx, active.id, "ACTIVE", hr.id)
      await newDevice(tx, active.id, "PENDING")
      const s = await check.getTodayStatus(tx as never, active.id, TZ)
      expect(s).toMatchObject({ device: "ACTIVE", activeDevice: { label: "iPhone" }, pendingDevice: { label: "iPhone" } })
      expect(await startCode(active.id)).toBe("OK")
    }))

  // ===== M6-02 FR-021 khóa thiết bị bổ sung (BR-019) =====

  async function deviceKey() {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])
    const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", pair.publicKey)
    const sign = async (msg: string) =>
      Buffer.from(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, new TextEncoder().encode(msg))).toString("base64url")
    return { jwk: { kty, crv, x, y }, sign }
  }
  /** Chấm bằng Passkey kèm (hoặc không) chữ ký khóa thiết bị; trả mã lỗi hoặc "OK". */
  async function keyedCheck(tx: Tx, userId: string, cred: SoftCredential, o: { require: boolean; sign?: (c: string) => Promise<string> }) {
    const c = { ...ctx(userId), requireDeviceKey: o.require }
    const s = await check.startCheck(tx, c, "IN")
    if (s.mode !== "PASSKEY") throw new Error("expected PASSKEY")
    const assertion = softAssertion(cred, { ...rp, challenge: s.options.challenge })
    const deviceSignature = o.sign ? await o.sign(s.options.challenge) : undefined
    return check.submitCheck(tx, c, { kind: "IN", assertion, deviceSignature, idempotencyKey: randomUUID() }).then(
      () => "OK",
      (e: { code: string }) => e.code,
    )
  }

  it("AC-074 đã đăng ký Passkey + khóa thiết bị, bật bắt buộc → chấm vào hợp lệ", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const key = await deviceKey()
      const { device, cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      await tx.device.update({ where: { id: device.id }, data: { devicePublicKey: key.jwk } })
      expect(await keyedCheck(tx, c.id, cred, { require: true, sign: key.sign })).toBe("OK")
    }))

  it("AC-073 Passkey đồng bộ sang máy tính (không có khóa thiết bị) → \"Thiết bị chưa được đăng ký\", không ghi; khóa máy khác cũng bị từ chối", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const key = await deviceKey()
      const other = await deviceKey()
      const { device, cred } = await newDevice(tx, c.id, "ACTIVE", hr.id)
      await tx.device.update({ where: { id: device.id }, data: { devicePublicKey: key.jwk } })
      expect(await keyedCheck(tx, c.id, cred, { require: true })).toBe("DEVICE_KEY_INVALID")
      expect(await keyedCheck(tx, c.id, cred, { require: true, sign: other.sign })).toBe("DEVICE_KEY_INVALID")
      // Chưa bật bắt buộc nhưng gửi chữ ký giả → vẫn từ chối
      expect(await keyedCheck(tx, c.id, cred, { require: false, sign: other.sign })).toBe("DEVICE_KEY_INVALID")
      expect(await tx.attendanceEvent.count({ where: { userId: c.id } })).toBe(0)
    }))

  it("AC-075 thiết bị đăng ký khi chưa có khóa (hoặc đã xoá dữ liệu): bật bắt buộc → phải đăng ký lại; chưa bật → vẫn chấm được", () =>
    inRollback(async (tx) => {
      await setupNetworks(tx)
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      const { cred } = await newDevice(tx, c.id, "ACTIVE", hr.id) // devicePublicKey = null
      expect(await keyedCheck(tx, c.id, cred, { require: true })).toBe("DEVICE_KEY_INVALID")
      expect(await keyedCheck(tx, c.id, cred, { require: false })).toBe("OK")
    }))

  it("FR-010 dải IP: chuẩn hoá, từ chối dải có bit host", async () => {
    await expect(normalizeCidr(db, "203.0.113.9")).resolves.toBe("203.0.113.9/32")
    await expect(normalizeCidr(db, "2001:db8:1::/48")).resolves.toBe("2001:db8:1::/48")
    await expect(normalizeCidr(db, "203.0.113.5/24")).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(normalizeCidr(db, "abc")).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
  })
})

describe.skipIf(!hasDb)("BR-006 database chặn hai lần chấm vào trong một ngày", async () => {
  const { db } = await import("@/lib/db")
  class Rollback extends Error {}
  it("chèn trực tiếp 2 IN cùng ngày → vi phạm unique một phần", async () => {
    await expect(
      db.$transaction(async (tx) => {
        const t = randomUUID().slice(0, 8)
        const u = await tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: "X" } })
        for (let i = 0; i < 2; i++) {
          await tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id)
            VALUES (gen_random_uuid(), ${u.id}::uuid, 'IN', now(), 'DEVICE_EXCEPTION', ${u.id}::uuid)`
        }
        throw new Rollback()
      }),
    ).rejects.toThrow(/attendance_events_one_in_per_day/)
  })
})
