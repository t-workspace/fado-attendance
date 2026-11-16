"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import type { PublicKeyCredentialCreationOptionsJSON, RegistrationResponseJSON } from "@simplewebauthn/server"
import { z } from "zod"
import { isOnboarded } from "@/features/identity/employees"
import { assertPolicyAccepted } from "@/features/policy/policy"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { Prisma, type DeviceStatus } from "@/lib/generated/prisma/client"
import { deviceJwkSchema } from "@/lib/device-key"
import { localDate } from "@/lib/time"
import { buildRegistrationOptions, challengeOf, verifyRegistration, type RpConfig } from "@/lib/webauthn"
import { MSG_DEVICE_KEY_UNSUPPORTED, MSG_NOT_ONBOARDED } from "./labels"
import { liveCredentialsOf, saveRegisteredDevice, saveRegistrationChallenge } from "./registration"
import { finishRegistrationSchema } from "./schema"

const rp = (): RpConfig => ({ rpID: env.WEBAUTHN_RP_ID, origin: env.WEBAUTHN_ORIGIN })

/**
 * API-006 startDeviceRegistration — FR-005, PER-002 (của mình).
 * Tạo challenge REGISTER hết hạn 60 s (BR-004), trả options WebAuthn.
 * BR-021 (M6-01): chưa đồng ý nội quy đang hiệu lực → POLICY_NOT_ACCEPTED. BR-035: chưa onboarding → NOT_ONBOARDED.
 */
export async function startDeviceRegistration(): Promise<ActionResult<PublicKeyCredentialCreationOptionsJSON>> {
  const user = await requireUser() // redirect phải nằm ngoài try (Next.js)
  try {
    await assertPolicyAccepted(db, user.id, localDate(new Date(), env.APP_TIMEZONE))
    // BR-035 — HR phải hoàn tất onboarding (công ty, phòng ban, vị trí, manager) trước
    if (!(await isOnboarded(db, user.id))) throw new AppError("NOT_ONBOARDED", MSG_NOT_ONBOARDED)
    const options = await buildRegistrationOptions(rp(), user, await liveCredentialsOf(user.id))
    await saveRegistrationChallenge(user.id, options.challenge)
    return { ok: true, data: options }
  } catch (e) {
    return toActionError(e)
  }
}

/**
 * API-007 finishDeviceRegistration — FR-005, PER-002 (của mình).
 * Kiểm chữ ký Passkey rồi lưu thiết bị "Chờ duyệt". Nhật ký thao tác (FR-004) thêm ở M0-07.
 */
export async function finishDeviceRegistration(input: unknown): Promise<ActionResult<{ deviceId: string; status: DeviceStatus }>> {
  const user = await requireUser()
  try {
    await assertPolicyAccepted(db, user.id, localDate(new Date(), env.APP_TIMEZONE))
    // BR-035 — HR phải hoàn tất onboarding (công ty, phòng ban, vị trí, manager) trước
    if (!(await isOnboarded(db, user.id))) throw new AppError("NOT_ONBOARDED", MSG_NOT_ONBOARDED)
    const { attestation, label, deviceKeyJwk } = finishRegistrationSchema.parse(input)
    // FR-021 — khóa thiết bị bổ sung: sai định dạng → từ chối; thiếu → chỉ từ chối khi đã bắt buộc (BR-019)
    const deviceKey = deviceKeyJwk ? deviceJwkSchema.parse(deviceKeyJwk) : null
    if (!deviceKey && env.REQUIRE_DEVICE_KEY === "1") {
      return { ok: false, error: { code: "DEVICE_KEY_UNSUPPORTED", message: MSG_DEVICE_KEY_UNSUPPORTED } }
    }
    const challenge = challengeOf(attestation)
    const credential = await verifyRegistration(rp(), attestation as RegistrationResponseJSON, challenge)
    const userAgent = (await headers()).get("user-agent")?.slice(0, 500) ?? null
    const device = await saveRegisteredDevice({ userId: user.id, challenge, label, credential, userAgent, deviceKey })
    revalidatePath("/me/device")
    revalidatePath("/hr/devices")
    return { ok: true, data: { deviceId: device.id, status: device.status } }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: { code: "CONFLICT", message: "Thiết bị này đã được đăng ký, vui lòng tải lại trang" } }
    }
    return toActionError(e)
  }
}
