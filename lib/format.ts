/** Định dạng vi-VN theo STYLE_DESIGN §7: ngày `dd/MM/yyyy`, giờ 24h `HH:mm`, theo múi giờ ứng dụng. */
export function formatDateTime(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d)
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? ""
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`
}
