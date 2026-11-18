"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import type { AuthenticationResponseJSON } from "@simplewebauthn/server"
import { z } from "zod"
import { requirePermission, requireUser } from "@/lib/auth"
import { clientIpFrom } from "@/lib/client-ip"
import { db } from "@/lib/db"
import { env, selfieEnabled } from "@/lib/env"
import { toActionError, type ActionResult } from "@/lib/errors"
import { localDate, localTime } from "@/lib/time"
import { assertPolicyAccepted } from "@/features/policy/policy"
import { withTransaction } from "@/lib/transaction"
import { deleteCalendarDay as deleteDay, upsertCalendarDay as upsertDay, type CalendarDayRow } from "./calendar"
import { isOneInPerDayViolation, isOneOutPerDayViolation, startCheck as start, submitCheck as submit, todayEvents, type CheckContext, type CheckReceipt, type StartCheckResult } from "./check"
import { decodeSelfie, SELFIE_MAX_BYTES, selfieUrlForEvent, uploadSelfie } from "./selfie"
import { deleteOfficeNetwork as deleteNetwork, normalizeCidr, upsertOfficeNetwork as upsertNetwork, type OfficeNetworkRow } from "./networks"

const kindSchema = z.enum(["IN", "OUT"])
const b64url = z.string().min(1).max(16_384).regex(/^[A-Za-z0-9_-]+$/)
const assertionSchema = z.object({
  id: b64url,
  rawId: b64url,
  type: z.literal("public-key"),
  response: z.looseObject({ clientDataJSON: b64url, authenticatorData: b64url, signature: b64url, userHandle: b64url.optional() }),
  authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
})
const submitSchema = z.object({
  kind: kindSchema,
  assertion: assertionSchema.optional(),
  challenge: b64url.max(128).optional(),
  deviceSignature: b64url.max(128).optional(),
  idempotencyKey: z.string().uuid(),
  /** FR-022 — ảnh JPEG base64 (không tiền tố data:), hoặc "missing" khi không chụp được */
  selfie: z
    .union([z.object({ base64: z.string().max(Math.ceil((SELFIE_MAX_BYTES * 4) / 3) + 16).regex(/^[A-Za-z0-9+/]+=*$/) }), z.literal("missing")])
    .optional(),
})

/** Ngữ cảnh chấm: IP thật lấy từ proxy tin cậy (ADR-010, AC-025) — không tin header trình duyệt tự gửi. */
async function contextFor(userId: string): Promise<CheckContext> {
  const h = await headers()
  return {
    userId,
    ip: clientIpFrom(h.get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS),
    timeZone: env.APP_TIMEZONE,
    rp: { rpID: env.WEBAUTHN_RP_ID, origin: env.WEBAUTHN_ORIGIN },
    requireDeviceKey: env.REQUIRE_DEVICE_KEY === "1",
  }
}

/** API-015 startCheck — FR-008, FR-009, FR-010; PER-001 (của mình). */
export async function startCheck(input: { kind: "IN" | "OUT" }): Promise<ActionResult<StartCheckResult>> {
  const user = await requireUser() // redirect nằm ngoài try (Next.js)
  try {
    await assertPolicyAccepted(db, user.id, localDate(new Date(), env.APP_TIMEZONE)) // BR-021
    return { ok: true, data: await start(db, await contextFor(user.id), kindSchema.parse(input?.kind)) }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-016 submitCheck — ghi lần chấm (§4.8). Telegram (FR-031), hộp điểm (FR-014)… thêm ở các task sau. */
export async function submitCheck(input: unknown): Promise<ActionResult<CheckReceipt>> {
  const user = await requireUser()
  try {
    const parsed = submitSchema.parse(input)
    await assertPolicyAccepted(db, user.id, localDate(new Date(), env.APP_TIMEZONE)) // BR-021
    const ctx = await contextFor(user.id)
    // FR-022 — chấm vào / ra khi bật selfie (M12-05): kiểm + upload ảnh lên RustFS TRƯỚC transaction (không gọi storage
    // trong tx — §4.8); giao dịch lỗi sau đó → object mồ côi, cron API-024 dọn
    let selfie: { key: string; sizeBytes: number } | "missing" | undefined
    if (selfieEnabled()) {
      selfie = parsed.selfie && parsed.selfie !== "missing" ? await uploadSelfie(decodeSelfie(parsed.selfie.base64)) : "missing"
    }
    const receipt = await withTransaction((tx) =>
      submit(tx, ctx, { ...parsed, assertion: parsed.assertion as AuthenticationResponseJSON | undefined, selfie }),
    )
    revalidatePath("/")
    return { ok: true, data: receipt }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    if (isOneInPerDayViolation(e)) {
      // Hai lần bấm gần như cùng lúc: lần kia đã ghi trước
      const t = await todayEvents(db, user.id, env.APP_TIMEZONE)
      const at = t.firstIn ? localTime(t.firstIn.occurred_at, env.APP_TIMEZONE) : ""
      return { ok: false, error: { code: "ALREADY_CHECKED_IN", message: `Bạn đã chấm vào lúc ${at}` } }
    }
    if (isOneOutPerDayViolation(e)) {
      const t = await todayEvents(db, user.id, env.APP_TIMEZONE)
      const at = t.lastOut ? localTime(t.lastOut.occurred_at, env.APP_TIMEZONE) : ""
      return { ok: false, error: { code: "ALREADY_CHECKED_OUT", message: `Bạn đã chấm ra lúc ${at} — chấm nhầm thì tạo đơn bù công` } }
    }
    return toActionError(e)
  }
}

const networkSchema = z.object({
  id: z.string().uuid().optional(),
  cidr: z.string().max(64),
  kind: z.enum(["ALLOW", "BLOCK"]),
  label: z.string().max(100),
})

/** API-018 upsertOfficeNetwork — FR-010, PER-015 (Admin). */
export async function upsertOfficeNetwork(input: z.input<typeof networkSchema>): Promise<ActionResult<OfficeNetworkRow>> {
  const actor = await requirePermission("network.manage")
  try {
    const v = networkSchema.parse(input)
    const cidr = await normalizeCidr(db, v.cidr) // ngoài transaction: lỗi ép kiểu không hủy transaction
    const row = await withTransaction((tx) => upsertNetwork(tx, actor, { ...v, cidr }))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: row }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-019 deleteOfficeNetwork — FR-010, PER-015 (Admin). */
export async function deleteOfficeNetwork(input: { id: string }): Promise<ActionResult<{ ok: true }>> {
  const actor = await requirePermission("network.manage")
  try {
    const id = z.string().uuid().parse(input?.id)
    const r = await withTransaction((tx) => deleteNetwork(tx, actor, id))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    return { ok: true, data: r }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

const calendarSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["HOLIDAY", "COMPENSATORY_OFF", "MAKEUP_WORKDAY"]),
  name: z.string().max(100),
})

/** API-021 upsertCalendarDay — FR-012, PER-015 (Admin). Ngày bị ảnh hưởng tính lại ngay (tính khi đọc — ADR-007). */
export async function upsertCalendarDay(input: z.input<typeof calendarSchema>): Promise<ActionResult<CalendarDayRow>> {
  const actor = await requirePermission("attendance_settings.manage")
  try {
    const v = calendarSchema.parse(input)
    const row = await withTransaction((tx) => upsertDay(tx, actor, v))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    revalidatePath("/")
    return { ok: true, data: row }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-022 deleteCalendarDay — FR-012, PER-015 (Admin). */
export async function deleteCalendarDay(input: { date: string }): Promise<ActionResult<{ ok: true }>> {
  const actor = await requirePermission("attendance_settings.manage")
  try {
    const date = calendarSchema.shape.date.parse(input?.date)
    const r = await withTransaction((tx) => deleteDay(tx, actor, date))
    revalidatePath("/admin/settings"); revalidatePath("/hr/settings"); revalidatePath("/hr/reward-rules")
    revalidatePath("/")
    return { ok: true, data: r }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}

/** API-023 getSelfieUrl — FR-023, PER-009 (chỉ HR). URL ảnh hết hạn sau 5 phút; ảnh quá 60 ngày → "Ảnh đã hết hạn lưu". */
export async function getSelfieUrl(input: { eventId: string }): Promise<ActionResult<{ url: string }>> {
  await requirePermission("timesheet.detail")
  try {
    const eventId = z.string().uuid().parse(input?.eventId)
    return { ok: true, data: { url: await selfieUrlForEvent(db, eventId) } }
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ" } }
    return toActionError(e)
  }
}
