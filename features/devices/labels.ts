/** Nhãn & thông báo dùng chung client/server cho MOD-01 (không import code server). */

export type DeviceStatusValue = "PENDING" | "ACTIVE" | "REJECTED" | "REVOKED"

/** BRD 2.3.2; badge theo STYLE_DESIGN §3.1. */
export const DEVICE_STATUS: Record<DeviceStatusValue, { label: string; variant: "warning" | "success" | "destructive" | "secondary" }> = {
  PENDING: { label: "Chờ duyệt", variant: "warning" },
  ACTIVE: { label: "Đang dùng", variant: "success" },
  REJECTED: { label: "Từ chối", variant: "destructive" },
  REVOKED: { label: "Đã thu hồi", variant: "secondary" },
}

/** Tên gợi nhớ cho thiết bị, đoán từ trình duyệt (HR vẫn đối chiếu trực tiếp — FR-006). */
export function guessDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase()
  if (ua.includes("iphone")) return "iPhone"
  if (ua.includes("ipad")) return "iPad"
  if (ua.includes("android")) return "Điện thoại Android"
  if (ua.includes("macintosh")) return "Máy Mac"
  if (ua.includes("windows")) return "Máy tính Windows"
  return "Thiết bị khác"
}

export const MSG_CANCELLED = "Bạn đã hủy đăng ký"
export const MSG_UNSUPPORTED = "Máy này chưa hỗ trợ Passkey (vân tay/FaceID). Bạn liên hệ HR để được bật ngoại lệ thiết bị."

/** FR-021 — trình duyệt không tạo / lưu được khóa thiết bị (quá cũ, chế độ ẩn danh, chặn bộ nhớ trang web). */
export const MSG_DEVICE_KEY_UNSUPPORTED =
  "Trình duyệt này không lưu được khóa thiết bị (chế độ ẩn danh hoặc trình duyệt cũ). Hãy mở bằng Safari / Chrome thường, hoặc liên hệ HR."

/**
 * Lỗi từ `startRegistration` (WebAuthn) → câu cho nhân viên (UC-002 E1, E2 — AC-010).
 * `name` theo DOMException / WebAuthnError của trình duyệt.
 */
export function registrationErrorMessage(error: unknown): string {
  const e = error as { name?: string; code?: string } | null
  // WebAuthnError giữ `name` của DOMException gốc (VD NotAllowedError có code ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY)
  const key = e?.code && e.code !== "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY" ? e.code : e?.name
  switch (key) {
    case "NotAllowedError":
    case "ERROR_CEREMONY_ABORTED":
    case "AbortError":
      return MSG_CANCELLED
    case "InvalidStateError":
    case "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED":
      return "Máy này đã được đăng ký rồi. Nếu đang chờ duyệt, bạn gặp HR để được duyệt."
    case "NotSupportedError":
    case "ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT":
    case "ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT":
      return MSG_UNSUPPORTED
    case "SecurityError":
    case "ERROR_INVALID_DOMAIN":
    case "ERROR_INVALID_RP_ID":
      return "Trang đang mở không đúng địa chỉ của ứng dụng. Bạn mở lại ứng dụng từ màn hình chính rồi thử lại."
    default:
      return "Không đăng ký được, vui lòng thử lại"
  }
}

/** BR-035 — chưa được HR hoàn tất onboarding thì chưa đăng ký thiết bị / chưa được duyệt. */
export const MSG_NOT_ONBOARDED =
  "Hồ sơ của bạn chưa được HR hoàn tất (công ty, phòng ban, vị trí, manager). Liên hệ HR rồi đăng ký thiết bị sau."
