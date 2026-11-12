/**
 * Ngày giờ theo múi giờ ứng dụng (BR-031): không suy ra ngày từ `new Date()` trần.
 * Hàm thuần — truyền `timeZone` (thường là `env.APP_TIMEZONE`).
 */

/** Độ lệch (ms) của múi giờ so với UTC tại thời điểm `at`. */
function offsetMs(at: Date, timeZone: string): number {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at)
  const n = (t: string) => Number(p.find((x) => x.type === t)!.value)
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - Math.floor(at.getTime() / 1000) * 1000
}

/** "YYYY-MM-DD" (ngày theo múi giờ) → thời điểm 00:00 của ngày đó. `null` nếu chuỗi sai. */
export function startOfLocalDay(ymd: string, timeZone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  if (!m) return null
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(guess)) return null
  const first = guess - offsetMs(new Date(guess), timeZone)
  return new Date(guess - offsetMs(new Date(first), timeZone))
}

/** Ngày "YYYY-MM-DD" theo múi giờ của một thời điểm (ngày công — BR-031). */
export function localDate(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)
}

/** Giờ "HH:mm" theo múi giờ. */
export function localTime(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(at)
}
