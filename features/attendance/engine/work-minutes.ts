/**
 * BR-007 — khung tính công (hàm thuần, giờ theo múi giờ ứng dụng — BR-031). Hai loại mốc giờ (PO 14/11, M12-02):
 * - **Khung chấm** (mặc định 07:30–20:00): chỉ chấm vào / ra trong khung này; phút làm chỉ tính trong khung.
 * - **Giờ làm theo quy định** (mặc định 08:30–17:30, nghỉ trưa 12:00–13:00 = 8 tiếng): vào sau giờ vào là đi muộn; vào sau
 *   hạn vào muộn (mặc định 10:15 = nửa buổi sáng) mất buổi sáng, tối đa ½ công (M12-03).
 * phút làm thực = min(ra, đóng chấm) − max(vào, mở chấm) − phần trùng nghỉ trưa. Mốc giờ HR cấu hình theo ngày hiệu lực
 * (`work_schedules`, SCR-023); `DEFAULT_WORK_RULES` là bộ đang áp dụng từ 14/11/2026.
 */

/** Mốc giờ của một ngày công, tính bằng phút trong ngày (0–1439). */
export type WorkRules = {
  /** Mở chấm — chấm trước giờ này bị chặn; phút làm tính từ đây */
  checkOpen: number
  /** Giờ vào theo quy định — vào ≤ mốc này là Đúng giờ (BR-008) */
  workStart: number
  /** Hạn vào muộn — vào sau mốc này mất buổi sáng, tối đa ½ công (M12-03) */
  lateLimit: number
  lunchStart: number
  lunchEnd: number
  /** Giờ về theo quy định (giờ vào + 8 tiếng + nghỉ trưa) */
  workEnd: number
  /** Đóng chấm — chấm sau giờ này bị chặn; phút làm tính tới đây */
  checkClose: number
}

const hm = (h: number, m = 0) => h * 60 + m

/** Bộ giờ từ 14/11/2026 (PO): chấm 07:30–20:00, làm 08:30–17:30, nghỉ trưa 12:00–13:00, hạn vào muộn 10:15. */
export const DEFAULT_WORK_RULES: WorkRules = {
  checkOpen: hm(7, 30),
  workStart: hm(8, 30),
  lateLimit: hm(10, 15),
  lunchStart: hm(12),
  lunchEnd: hm(13),
  workEnd: hm(17, 30),
  checkClose: hm(20),
}

/** Bộ giờ trước 14/11/2026 (đúng giờ ≤ 09:00, chưa có hạn vào muộn) — giữ để công các ngày cũ không đổi. */
export const LEGACY_WORK_RULES: WorkRules = {
  checkOpen: hm(7, 30),
  workStart: hm(9),
  lateLimit: hm(12),
  lunchStart: hm(12),
  lunchEnd: hm(13),
  workEnd: hm(18),
  checkClose: hm(20),
}

/** Ngày áp dụng giờ làm 08:30–17:30 + hạn vào muộn (PO 14/11/2026). */
export const WORK_RULES_V2_FROM = "2026-11-14"

/** Bộ giờ mặc định theo ngày (khớp 2 dòng seed của `work_schedules`) — dùng khi không có cấu hình HR. */
export const defaultRulesFor = (date: string): WorkRules => (date < WORK_RULES_V2_FROM ? LEGACY_WORK_RULES : DEFAULT_WORK_RULES)

/** Bí danh giữ tương thích (khung mặc định). Code mới dùng `WorkRules` của ngày đó. */
export const DAY_START = DEFAULT_WORK_RULES.checkOpen
export const DAY_END = DEFAULT_WORK_RULES.checkClose
export const LUNCH_START = DEFAULT_WORK_RULES.lunchStart
export const LUNCH_END = DEFAULT_WORK_RULES.lunchEnd

/** Phút trong ngày (0–1439) theo múi giờ. */
export function minuteOfDay(at: Date, timeZone: string): number {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at)
  return Number(p.find((x) => x.type === "hour")!.value) * 60 + Number(p.find((x) => x.type === "minute")!.value)
}

/** Phút làm thực giữa hai mốc phút-trong-ngày (cùng một ngày công). */
export function workMinutesBetween(inMin: number, outMin: number, rules: WorkRules = DEFAULT_WORK_RULES): { minutes: number; after20h: boolean } {
  const start = Math.max(inMin, rules.checkOpen)
  const end = Math.min(outMin, rules.checkClose)
  const lunch = Math.max(0, Math.min(end, rules.lunchEnd) - Math.max(start, rules.lunchStart))
  return { minutes: Math.max(0, end - start - lunch), after20h: outMin > rules.checkClose }
}

export function workMinutes(inAt: Date, outAt: Date, timeZone: string, rules: WorkRules = DEFAULT_WORK_RULES) {
  return workMinutesBetween(minuteOfDay(inAt, timeZone), minuteOfDay(outAt, timeZone), rules)
}

/** 510 → "08:30". */
export function formatHm(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`
}

/** "8 giờ 19 phút" (STYLE_DESIGN §7). */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} phút`
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`
}

/** Số phút làm đủ một ngày / nửa ngày (BR-008 — cố định, không cấu hình). */
export const FULL_DAY = 480
export const HALF_DAY = 240

/** Hạn vào muộn gợi ý = giờ vào + nửa buổi sáng (giờ vào → nghỉ trưa), làm tròn xuống 5 phút. */
export const suggestedLateLimit = (r: Pick<WorkRules, "workStart" | "lunchStart">) =>
  r.workStart + Math.floor((r.lunchStart - r.workStart) / 2 / 5) * 5

/** Ngoài khung chấm? → câu báo; trong khung → null (M12-04). */
export function checkWindowError(minute: number, r: WorkRules): string | null {
  if (minute < r.checkOpen) return `Chưa tới giờ chấm công — mở từ ${formatHm(r.checkOpen)}`
  if (minute > r.checkClose) return `Đã hết giờ chấm công (${formatHm(r.checkClose)}) — quên chấm thì tạo đơn bù công`
  return null
}

/**
 * Kiểm bộ mốc giờ HR nhập (cùng quy tắc với CHECK của `work_schedules`). `null` = hợp lệ.
 * Thứ tự: mở chấm ≤ giờ vào < hạn vào muộn ≤ nghỉ trưa < hết nghỉ trưa < giờ về ≤ đóng chấm; giờ vào → giờ về trừ nghỉ
 * trưa đúng 8 tiếng.
 */
export function workRulesError(r: WorkRules): { field: keyof WorkRules; message: string } | null {
  for (const [k, v] of Object.entries(r) as [keyof WorkRules, number][]) {
    if (!Number.isInteger(v) || v < 0 || v > 1439) return { field: k, message: "Giờ không hợp lệ" }
  }
  if (r.checkOpen > r.workStart) return { field: "checkOpen", message: "Giờ mở chấm phải từ giờ vào trở về trước" }
  if (r.lateLimit <= r.workStart) return { field: "lateLimit", message: "Hạn vào muộn phải sau giờ vào" }
  if (r.lateLimit > r.lunchStart) return { field: "lateLimit", message: "Hạn vào muộn phải trước giờ nghỉ trưa" }
  if (r.lunchEnd <= r.lunchStart) return { field: "lunchEnd", message: "Giờ hết nghỉ trưa phải sau giờ bắt đầu nghỉ" }
  if (r.workEnd <= r.lunchEnd) return { field: "workEnd", message: "Giờ về phải sau giờ nghỉ trưa" }
  const span = r.workEnd - r.workStart - (r.lunchEnd - r.lunchStart)
  if (span !== FULL_DAY) {
    return { field: "workEnd", message: `Giờ vào → giờ về trừ nghỉ trưa phải đúng 8 tiếng (đang là ${formatDuration(Math.max(0, span))})` }
  }
  if (r.checkClose < r.workEnd) return { field: "checkClose", message: "Giờ đóng chấm phải từ giờ về trở về sau" }
  return null
}

/** "08:30" → 510; sai định dạng → null. */
export function parseHm(s: string | null | undefined): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s ?? "")
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
