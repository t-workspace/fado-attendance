/**
 * FR-051 / BR-037 — Vinh danh tháng (SCR-026), hàm thuần. Đề bài: "không so sánh hơn thua, hàng tháng tự vinh danh
 * người chuyên cần nhất" ⇒ người chuyên cần nhất = **mọi người đạt 💎 Kim cương** (ngưỡng cố định, nhiều người cùng đạt).
 *
 * - Chỉ liệt kê người đạt Kim cương; không bao giờ có tên người không đạt, không số thứ tự, không số liệu từng người.
 * - Xếp theo tên gọi (từ cuối của họ tên) rồi họ tên, bảng chữ cái tiếng Việt — thứ tự không mang nghĩa hơn kém.
 * - Người tự ẩn tên (`honorHidden`) không hiện, chỉ đếm vào "và N người khác".
 * - Số liệu tập thể (cả công ty đúng giờ bao nhiêu % số ngày) — không tách theo người.
 */
import type { TierValue } from "./tier"

export type HonorEntry = {
  userId: string
  fullName: string
  /** "Công ty · Phòng ban" (đã ghép sẵn), null nếu chưa onboarding */
  unit: string | null
  tier: TierValue
  hidden: boolean
  onTimeDays: number
  requiredDays: number
}

export type Honoree = { userId: string; name: string; initials: string; unit: string | null; isMe: boolean }

export type HonorList = {
  honorees: Honoree[]
  /** Người đạt Kim cương nhưng tự ẩn tên */
  hiddenCount: number
  /** Tổng số người đạt Kim cương (gồm người ẩn tên) */
  diamondCount: number
  /** Tỉ lệ ngày Đúng giờ của cả công ty (0–1), null khi chưa có ngày nào phải đi làm */
  companyOnTimeRate: number | null
  /** Người đang xem: đạt Kim cương · có đang ẩn tên */
  me: { diamond: boolean; hidden: boolean } | null
}

const collator = new Intl.Collator("vi", { sensitivity: "base" })

/** Tên gọi = từ cuối của họ tên (như lời chúc — FR-013). */
export const givenName = (fullName: string) => fullName.trim().split(/\s+/).at(-1) ?? ""

/** "Nguyễn Minh Thuận" → "MT" (hai chữ cái đầu của hai từ cuối). */
export function initialsOf(fullName: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean)
  return words
    .slice(-2)
    .map((w) => w[0]!.toLocaleUpperCase("vi"))
    .join("")
}

export function compareByGivenName(a: string, b: string) {
  return collator.compare(givenName(a), givenName(b)) || collator.compare(a, b)
}

export function buildHonorList(entries: HonorEntry[], meId: string | null): HonorList {
  const diamonds = entries.filter((e) => e.tier === "DIAMOND")
  const shown = diamonds.filter((e) => !e.hidden).sort((a, b) => compareByGivenName(a.fullName, b.fullName))
  const required = entries.reduce((s, e) => s + e.requiredDays, 0)
  const onTime = entries.reduce((s, e) => s + e.onTimeDays, 0)
  const mine = meId ? entries.find((e) => e.userId === meId) : undefined
  return {
    honorees: shown.map((e) => ({ userId: e.userId, name: e.fullName.trim(), initials: initialsOf(e.fullName), unit: e.unit, isMe: e.userId === meId })),
    hiddenCount: diamonds.length - shown.length,
    diamondCount: diamonds.length,
    companyOnTimeRate: required > 0 ? onTime / required : null,
    me: mine ? { diamond: mine.tier === "DIAMOND", hidden: mine.hidden } : null,
  }
}
