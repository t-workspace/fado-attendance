/**
 * Lỗi nghiệp vụ mang mã ở SYSTEM_DESIGN.md §5.6 (VD "SELF_ACTION_FORBIDDEN", "ALREADY_CHECKED_IN").
 * Ném trong transaction là rollback; action bắt lỗi này và trả { ok: false, error: { code, message } }.
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
  ) {
    super(message ?? code)
    this.name = "AppError"
  }
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } }

export function toActionError(e: unknown): ActionResult<never> {
  if (e instanceof AppError) return { ok: false, error: { code: e.code, message: e.message } }
  console.error(e)
  return { ok: false, error: { code: "INTERNAL_ERROR", message: "Có lỗi, vui lòng thử lại" } }
}

/** Lỗi nhập liệu gắn với một ô của form (hiện ngay dưới ô — STYLE_DESIGN §6). */
export class FieldError extends AppError {
  constructor(
    public readonly field: string,
    message: string,
  ) {
    super("VALIDATION_ERROR", message)
  }
}
