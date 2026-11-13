/**
 * FR-013 — lời chúc sáng / tạm biệt (hàm thuần). Biến: {ten} tên gọi, {chuoi} "8 ngày", {diem} "+6 điểm", {gio_lam} "8 giờ 24 phút".
 * Câu trong kho không có biến thì hệ thống tự thêm phần số liệu (AC-039: tên + 🔥 + điểm; AC-040: giờ làm).
 */

export type GreetingKindValue = "MORNING" | "GOODBYE"

export const GREETING_VARIABLES = ["{ten}", "{chuoi}", "{diem}", "{gio_lam}"] as const

/** Câu mặc định khi kho trống (AC-041). */
export const DEFAULT_GREETINGS: Record<GreetingKindValue, string> = {
  MORNING: "Chào {ten}! Chúc bạn một ngày làm việc thật vui ☀️",
  GOODBYE: "Hẹn mai gặp lại, {ten}! Hôm nay bạn làm {gio_lam} 👋",
}

export type GreetingData = {
  name: string
  /** Chuỗi đúng giờ hiện tại */
  streak?: number
  /** Điểm hộp vừa mở (lúc chấm vào) */
  points?: number
  /** Phút làm thực (lúc chấm ra) — đã định dạng "8 giờ 24 phút" */
  workDuration?: string
}

/** Chọn câu xoay vòng theo `seed` (id lần chấm) — bấm lặp (idempotency) ra cùng một câu. */
export function pickBySeed<T>(items: T[], seed: string): T | null {
  if (!items.length) return null
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return items[h % items.length]!
}

export function renderGreeting(kind: GreetingKindValue, template: string | null, d: GreetingData): string {
  const t = template?.trim() || DEFAULT_GREETINGS[kind]
  const streak = d.streak && d.streak > 0 ? `${d.streak} ngày` : ""
  const points = d.points && d.points > 0 ? `+${d.points} điểm` : ""
  let text = t
    .replaceAll("{ten}", d.name)
    .replaceAll("{chuoi}", streak)
    .replaceAll("{diem}", points)
    .replaceAll("{gio_lam}", d.workDuration ?? "")
    .replace(/\s{2,}/g, " ")
    .trim()
  const extras: string[] = []
  if (kind === "MORNING") {
    if (streak && !t.includes("{chuoi}")) extras.push(`🔥 ${streak}`)
    if (points && !t.includes("{diem}")) extras.push(`🎁 ${points}`)
  } else if (d.workDuration && !t.includes("{gio_lam}")) {
    extras.push(`Hôm nay bạn làm ${d.workDuration}`)
  }
  if (extras.length) text = `${text} ${extras.join(" · ")}`
  return text
}
