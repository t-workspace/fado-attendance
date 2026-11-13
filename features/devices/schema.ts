import { z } from "zod"

const b64url = z.string().min(1).max(16_384).regex(/^[A-Za-z0-9_-]+$/)

/** RegistrationResponseJSON do `@simplewebauthn/browser` trả — chỉ nhận đúng hình dạng, giới hạn kích thước. */
export const registrationResponseSchema = z.object({
  id: b64url,
  rawId: b64url,
  type: z.literal("public-key"),
  response: z.looseObject({
    clientDataJSON: b64url,
    attestationObject: b64url,
    transports: z.array(z.string().max(32)).max(10).optional(),
  }),
  authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
})

/**
 * API-007 input. `deviceKeyJwk` (FR-021): khóa công khai của khóa thiết bị bổ sung — chỉ nhận dạng thô ở đây, kiểm đủ
 * (EC P-256, x/y 32 byte) bằng `deviceJwkSchema` ở server (`lib/device-key`, không import được từ client).
 */
export const finishRegistrationSchema = z.object({
  attestation: registrationResponseSchema,
  label: z.string().trim().min(1).max(60),
  deviceKeyJwk: z.record(z.string(), z.unknown()).nullish(),
})

export type FinishRegistrationInput = z.input<typeof finishRegistrationSchema>
