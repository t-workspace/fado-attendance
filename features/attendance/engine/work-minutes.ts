/**
 * BR-007 — khung tính công (hàm thuần, giờ theo múi giờ ứng dụng — BR-031). Hai loại mốc giờ (PO 14/11, M12-02):
 * - **Khung chấm**: chỉ chấm vào / ra trong khung này, ngoài khung báo "Ngoài thời gian làm việc". Từ 19/11/2026
 *   (quy tắc v3, PO 18/11) mặc định 05:00–24:00 (23:59); trước đó 07:30–20:00.
 * - **Giờ làm theo quy định** (mặc định 08:30–17:30, nghỉ trưa 12:00–13:00 = 8 tiếng), chia hai buổi: sáng 08:30–12:00,
 *   chiều 13:00–17:30. Từ 19/11/2026 công tính theo buổi (`compute-day.ts`), không còn hạn vào muộn 10:15.
 * Phút làm thực: v3 = min(ra, đóng chấm) − max(vào, giờ vào) − phần trùng nghỉ trưa (đến sớm không cộng phút);
 * trước 19/11 = min(ra, đóng chấm) − max(vào, mở chấm) − phần trùng nghỉ trưa. Mốc giờ HR cấu hình theo ngày hiệu lực
 * (`work_schedules`, SCR-023); `DEFAULT_WORK_RULES` là bộ đang áp dụng từ 19/11/2026.
 */

/** Mốc giờ của một ngày công, tính bằng phút trong ngày (0–1439). */
export type WorkRules = {
  /** Mở chấm — chấm trước giờ này bị chặn */
  checkOpen: number
  /** Giờ vào theo quy định — vào ≤ mốc này là Đúng giờ (BR-008) */
  workStart: number
  /**
   * Hạn vào muộn — chỉ cho ngày trước 19/11/2026 (M12-03: vào sau mốc này mất buổi sáng). Quy tắc v3 bỏ mốc này;
   * bộ giờ mới lưu = `lunchStart` (không có hiệu lực).
   */
  lateLimit: number
  lunchStart: number
  lunchEnd: number
  /** Giờ về theo quy định (giờ vào + 8 tiếng + nghỉ trưa) — ra trước mốc này là Về sớm (v3) */
  workEnd: number
  /** Đóng chấm — chấm sau giờ này bị chặn; phút làm tính tới đây */
  checkClose: number
}

const hm = (h: number, m = 0) => h * 60 + m

/** Ngày áp dụng quy tắc chấm công v3 (PO 18/11/2026): khung 05:00–24:00, công theo buổi, về sớm, bỏ hạn vào muộn. */
export const RULES_V3_FROM = "2026-11-19"

/** Bộ giờ từ 19/11/2026 (v3): chấm 05:00–23:59, làm 08:30–17:30, nghỉ trưa 12:00–13:00; không hạn vào muộn (= 12:00). */
export const DEFAULT_WORK_RULES: WorkRules = {
  checkOpen: hm(5),
  workStart: hm(8, 30),
  lateLimit: hm(12),
  lunchStart: hm(12),
  lunchEnd: hm(13),
  workEnd: hm(17, 30),
  checkClose: hm(23, 59),
}

/** Bộ giờ 14/11 → 18/11/2026: chấm 07:30–20:00, làm 08:30–17:30, hạn vào muộn 10:15 — giữ để công các ngày đó không đổi. */
export const V2_WORK_RULES: WorkRules = {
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

/** Bộ giờ mặc định theo ngày (khớp các dòng seed của `work_schedules`) — dùng khi không có cấu hình HR. */
export const defaultRulesFor = (date: string): WorkRules =>
  date < WORK_RULES_V2_FROM ? LEGACY_WORK_RULES : date < RULES_V3_FROM ? V2_WORK_RULES : DEFAULT_WORK_RULES

/** Ngày tính theo quy tắc v3 (công theo buổi)? */
export const isV3 = (date: string) => date >= RULES_V3_FROM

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

/**
 * Phút làm thực giữa hai mốc phút-trong-ngày (cùng một ngày công). `from`: tính từ mở chấm (trước 19/11, và giờ tăng ca
 * ngày nghỉ) hoặc từ giờ vào theo quy định (v3 — đến sớm không cộng phút).
 */
export function workMinutesBetween(
  inMin: number, outMin: number, rules: WorkRules = DEFAULT_WORK_RULES, from: "checkOpen" | "workStart" = "checkOpen",
): { minutes: number; after20h: boolean } {
  const start = Math.max(inMin, from === "workStart" ? rules.workStart : rules.checkOpen)
  const end = Math.min(outMin, rules.checkClose)
  const lunch = Math.max(0, Math.min(end, rules.lunchEnd) - Math.max(start, rules.lunchStart))
  return { minutes: Math.max(0, end - start - lunch), after20h: outMin > rules.checkClose }
}

/**
 * Quy tắc v3 (PO 19/11/2026) — tách phút của một ngày thành giờ làm theo quy định và dư công, không tính nghỉ trưa:
 * - `minutes`: phút nằm trong giờ làm theo quy định (giờ vào → giờ về, trừ nghỉ trưa) — tối đa 8 tiếng; vào / ra trong
 *   khoảng nghỉ trưa thì chỉ tính từ hết nghỉ trưa / đến bắt đầu nghỉ trưa. Cộng vào tổng giờ tháng.
 * - `extra`: dư công = phút đến sớm trước giờ vào + phút ở lại sau giờ về (tối đa đến đóng chấm).
 */
export function splitDayMinutes(inMin: number, outMin: number, rules: WorkRules = DEFAULT_WORK_RULES): { minutes: number; extra: number } {
  const start = Math.max(inMin, rules.workStart)
  const end = Math.min(outMin, rules.workEnd)
  const lunch = Math.max(0, Math.min(end, rules.lunchEnd) - Math.max(start, rules.lunchStart))
  const minutes = Math.max(0, end - start - lunch)
  const early = Math.max(0, Math.min(outMin, rules.workStart) - Math.max(inMin, rules.checkOpen))
  const late = Math.max(0, Math.min(outMin, rules.checkClose) - Math.max(inMin, rules.workEnd))
  return { minutes, extra: early + late }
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

/** Mốc đóng chấm để hiển thị: 23:59 (hết ngày) → "24:00". */
export const formatClose = (minute: number) => formatHm(minute >= 1439 ? 1440 : minute)

/** "05:00–24:00" — khung chấm hiển thị cho người dùng. */
export const checkWindowLabel = (r: Pick<WorkRules, "checkOpen" | "checkClose">) => `${formatHm(r.checkOpen)}–${formatClose(r.checkClose)}`

/** Câu báo khi bấm chấm ngoài khung chấm (PO 18/11/2026). */
export const outsideWindowMessage = (r: Pick<WorkRules, "checkOpen" | "checkClose">) =>
  `Ngoài thời gian làm việc — chấm công được từ ${checkWindowLabel(r)}`

/** Ngoài khung chấm? → câu báo; trong khung → null (M12-04, sửa 18/11/2026). */
export function checkWindowError(minute: number, r: WorkRules): string | null {
  return minute < r.checkOpen || minute > r.checkClose ? outsideWindowMessage(r) : null
}

/**
 * Kiểm bộ mốc giờ HR nhập (cùng quy tắc với CHECK của `work_schedules`). `null` = hợp lệ.
 * Thứ tự: mở chấm ≤ giờ vào < nghỉ trưa < hết nghỉ trưa < giờ về ≤ đóng chấm; giờ vào → giờ về trừ nghỉ trưa đúng 8 tiếng.
 * Hạn vào muộn (chỉ còn cho ngày cũ) phải nằm trong (giờ vào, nghỉ trưa] — bộ mới đặt = nghỉ trưa (`withoutLateLimit`).
 */
export function workRulesError(r: WorkRules): { field: keyof WorkRules; message: string } | null {
  for (const [k, v] of Object.entries(r) as [keyof WorkRules, number][]) {
    if (!Number.isInteger(v) || v < 0 || v > 1439) return { field: k, message: "Giờ không hợp lệ" }
  }
  if (r.workStart >= r.lunchStart) return { field: "workStart", message: "Giờ vào phải trước giờ nghỉ trưa" }
  if (r.checkOpen > r.workStart) return { field: "checkOpen", message: "Giờ mở chấm phải từ giờ vào trở về trước" }
  if (r.lateLimit <= r.workStart || r.lateLimit > r.lunchStart) return { field: "lateLimit", message: "Hạn vào muộn phải trong buổi sáng" }
  if (r.lunchEnd <= r.lunchStart) return { field: "lunchEnd", message: "Giờ hết nghỉ trưa phải sau giờ bắt đầu nghỉ" }
  if (r.workEnd <= r.lunchEnd) return { field: "workEnd", message: "Giờ về phải sau giờ nghỉ trưa" }
  const span = r.workEnd - r.workStart - (r.lunchEnd - r.lunchStart)
  if (span !== FULL_DAY) {
    return { field: "workEnd", message: `Giờ vào → giờ về trừ nghỉ trưa phải đúng 8 tiếng (đang là ${formatDuration(Math.max(0, span))})` }
  }
  if (r.checkClose < r.workEnd) return { field: "checkClose", message: "Giờ đóng chấm phải từ giờ về trở về sau" }
  return null
}

/** Bộ giờ mới (v3) không còn hạn vào muộn: lưu = giờ nghỉ trưa để khớp CHECK của `work_schedules`. */
export const withoutLateLimit = <T extends WorkRules>(r: T): T => ({ ...r, lateLimit: r.lunchStart })

/** "08:30" → 510; sai định dạng → null. */
export function parseHm(s: string | null | undefined): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s ?? "")
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
