/**
 * BR-007 — khung tính công (hàm thuần, giờ theo múi giờ ứng dụng — BR-031):
 * phút làm thực = min(ra, 20:00) − max(vào, 07:30) − phần trùng 12:00–13:00; ghi giờ thật nhưng chỉ tính trong khung;
 * ra sau 20:00 gắn cờ. `computeDay` đầy đủ (trạng thái ngày, công) làm ở M3-02 (FR-011).
 */

export const DAY_START = 7 * 60 + 30 // 07:30
export const DAY_END = 20 * 60 // 20:00
export const LUNCH_START = 12 * 60
export const LUNCH_END = 13 * 60

/** Phút trong ngày (0–1439) theo múi giờ. */
export function minuteOfDay(at: Date, timeZone: string): number {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at)
  return Number(p.find((x) => x.type === "hour")!.value) * 60 + Number(p.find((x) => x.type === "minute")!.value)
}

/** Phút làm thực giữa hai mốc phút-trong-ngày (cùng một ngày công). */
export function workMinutesBetween(inMin: number, outMin: number): { minutes: number; after20h: boolean } {
  const start = Math.max(inMin, DAY_START)
  const end = Math.min(outMin, DAY_END)
  const lunch = Math.max(0, Math.min(end, LUNCH_END) - Math.max(start, LUNCH_START))
  return { minutes: Math.max(0, end - start - lunch), after20h: outMin > DAY_END }
}

export function workMinutes(inAt: Date, outAt: Date, timeZone: string) {
  return workMinutesBetween(minuteOfDay(inAt, timeZone), minuteOfDay(outAt, timeZone))
}

/** "8 giờ 19 phút" (STYLE_DESIGN §7). */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} phút`
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`
}
