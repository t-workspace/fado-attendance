/**
 * FR-029 — app giữ lỗi chấm công gần nhất trên máy (localStorage) để gửi kèm báo lỗi cho HR.
 * Chỉ là tiện ích trên máy người dùng: đọc / ghi bọc try/catch, không có cũng không sao.
 */

const KEY = "fado:last-check-error"

export type LastCheckError = { code: string; message: string; at: string }

export function rememberCheckError(e: { code: string; message: string }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: e.code, message: e.message.slice(0, 300), at: new Date().toISOString() }))
  } catch {
    /* trình duyệt chặn lưu trữ — bỏ qua */
  }
}

export function readLastCheckError(): LastCheckError | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as LastCheckError
    return typeof v?.code === "string" ? v : null
  } catch {
    return null
  }
}
