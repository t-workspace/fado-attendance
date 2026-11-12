import { describe, expect, it } from "vitest"
import { DEVICE_STATUS, guessDeviceLabel, MSG_CANCELLED, MSG_UNSUPPORTED, registrationErrorMessage } from "@/features/devices/labels"
import { finishRegistrationSchema } from "@/features/devices/schema"
import { AppError } from "@/lib/errors"
import { buildRegistrationOptions, challengeOf, verifyRegistration } from "@/lib/webauthn"
import { softRegistration } from "./helpers/soft-authenticator"

const rp = { rpID: "localhost", origin: "http://localhost:3000" }
const user = { id: "6f1c2a3b-0000-4000-8000-000000000001", email: "nv@fado.vn", fullName: "Nhân Viên Thử" }

describe("FR-005 đăng ký thiết bị bằng Passkey — phần kiểm chữ ký", () => {
  it("API-006 options: bắt buộc vân tay/FaceID, Passkey trên chính máy, 60 giây, không attestation", async () => {
    const o = await buildRegistrationOptions(rp, user, [])
    expect(o.rp).toEqual({ name: "Fado Attendance", id: "localhost" })
    expect(o.authenticatorSelection).toMatchObject({
      userVerification: "required",
      residentKey: "preferred",
      authenticatorAttachment: "platform",
    })
    expect(o.timeout).toBe(60_000)
    expect(o.attestation).toBe("none")
    expect(o.challenge.length).toBeGreaterThan(20)
  })

  it("API-006 không cho tạo lại Passkey đang dùng / chờ duyệt (excludeCredentials)", async () => {
    const credentialId = new Uint8Array([1, 2, 3, 4])
    const o = await buildRegistrationOptions(rp, user, [{ credentialId, transports: ["internal"] }])
    expect(o.excludeCredentials).toEqual([{ id: "AQIDBA", type: "public-key", transports: ["internal"] }])
  })

  it("AC-009 phản hồi hợp lệ từ điện thoại → lấy được khoá công khai để lưu thiết bị", async () => {
    const { challenge } = await buildRegistrationOptions(rp, user, [])
    const response = softRegistration({ ...rp, challenge })
    expect(challengeOf(response)).toBe(challenge)
    const cred = await verifyRegistration(rp, response, challenge)
    expect(Buffer.from(cred.credentialId).toString("base64url")).toBe(response.id)
    expect(cred.publicKey.length).toBeGreaterThan(0)
    expect(cred.counter).toBe(0)
    expect(cred.transports).toEqual(["internal"])
    expect(cred.backupEligible).toBe(false)
  })

  it("ADR-011 ghi nhận Passkey đồng bộ (iCloud / Google)", async () => {
    const response = softRegistration({ ...rp, challenge: "Y2hhbGxlbmdlLWJhY2t1cA" , backedUp: true })
    const cred = await verifyRegistration(rp, response, "Y2hhbGxlbmdlLWJhY2t1cA")
    expect(cred).toMatchObject({ backupEligible: true, backupState: true })
  })

  it.each([
    ["sai challenge", { challenge: "Y2hhbGxlbmdlLWE" }, "Y2hhbGxlbmdlLWI"],
    ["không xác thực vân tay/FaceID (thiếu UV)", { challenge: "Y2hhbGxlbmdlLXV2", userVerified: false }, "Y2hhbGxlbmdlLXV2"],
    ["trang khác tên miền", { challenge: "Y2hhbGxlbmdlLW8", origin: "https://evil.example" }, "Y2hhbGxlbmdlLW8"],
  ])("từ chối khi %s → PASSKEY_VERIFY_FAILED", async (_name, opts, expected) => {
    const response = softRegistration({ ...rp, ...opts })
    await expect(verifyRegistration(rp, response, expected)).rejects.toMatchObject({ code: "PASSKEY_VERIFY_FAILED" })
  })

  it("clientDataJSON hỏng → PASSKEY_VERIFY_FAILED", () => {
    expect(() => challengeOf({ response: { clientDataJSON: "bm90LWpzb24", attestationObject: "", transports: [] } })).toThrow(AppError)
  })

  it("API-007 input: nhận đúng hình dạng phản hồi, chặn dữ liệu lạ", () => {
    const attestation = softRegistration({ ...rp, challenge: "Y2hhbGxlbmdl" })
    expect(finishRegistrationSchema.safeParse({ attestation, label: "iPhone" }).success).toBe(true)
    expect(finishRegistrationSchema.safeParse({ attestation: { ...attestation, type: "x" }, label: "iPhone" }).success).toBe(false)
    expect(finishRegistrationSchema.safeParse({ attestation, label: "" }).success).toBe(false)
    expect(
      finishRegistrationSchema.safeParse({ attestation: { ...attestation, id: "có dấu" }, label: "iPhone" }).success,
    ).toBe(false)
  })
})

describe("FR-005 phía điện thoại — thông báo cho nhân viên", () => {
  it("AC-010 bấm Hủy ở hộp thoại vân tay → \"Bạn đã hủy đăng ký\"", () => {
    expect(MSG_CANCELLED).toBe("Bạn đã hủy đăng ký")
    // DOMException trần và WebAuthnError của @simplewebauthn/browser
    expect(registrationErrorMessage({ name: "NotAllowedError" })).toBe(MSG_CANCELLED)
    expect(registrationErrorMessage({ name: "NotAllowedError", code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY" })).toBe(MSG_CANCELLED)
    expect(registrationErrorMessage({ name: "AbortError", code: "ERROR_CEREMONY_ABORTED" })).toBe(MSG_CANCELLED)
  })

  it("UC-002 E1 máy không hỗ trợ → hướng dẫn liên hệ HR", () => {
    expect(registrationErrorMessage({ name: "NotSupportedError" })).toBe(MSG_UNSUPPORTED)
    expect(registrationErrorMessage({ name: "ConstraintError", code: "ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT" })).toBe(
      MSG_UNSUPPORTED,
    )
    expect(MSG_UNSUPPORTED).toContain("liên hệ HR")
  })

  it("đoán tên thiết bị theo trình duyệt", () => {
    expect(guessDeviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iPhone")
    expect(guessDeviceLabel("Mozilla/5.0 (Linux; Android 14; SM-S918B)")).toBe("Điện thoại Android")
  })

  it("nhãn trạng thái thiết bị đúng chữ BRD 2.3.2", () => {
    expect(Object.values(DEVICE_STATUS).map((s) => s.label)).toEqual(["Chờ duyệt", "Đang dùng", "Từ chối", "Đã thu hồi"])
  })
})
