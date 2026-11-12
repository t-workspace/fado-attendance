/**
 * IP thật của người dùng sau proxy (ADR-010, BR-005).
 * Traefik của Coolify NỐI IP nó thấy vào cuối X-Forwarded-For, nên chỉ tin các phần tử do proxy thêm:
 * lấy phần tử thứ `trustedHops` tính từ phải. Mọi phần tử bên trái do trình duyệt tự gửi → không tin (AC-025).
 */
export function clientIpFrom(xForwardedFor: string | null, trustedHops: number, fallback: string | null = null) {
  if (trustedHops <= 0) return fallback
  const parts = (xForwardedFor ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.length >= trustedHops ? normalizeIp(parts[parts.length - trustedHops]!) : fallback
}

/** Bỏ dạng IPv4 nhúng trong IPv6 ("::ffff:203.0.113.9" → "203.0.113.9") và cổng; trả null nếu không phải IP. */
export function normalizeIp(raw: string): string | null {
  let ip = raw.trim()
  if (/^\[.+\](:\d+)?$/.test(ip)) ip = ip.slice(1, ip.indexOf("]")) // [IPv6]:port
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.split(":")[0]! // IPv4:port
  if (/^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(ip)) ip = ip.slice(7)
  return isIpLiteral(ip) ? ip.toLowerCase() : null
}

function isIpLiteral(ip: string): boolean {
  if (/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip)) return ip.split(".").every((o) => Number(o) <= 255)
  return /^[0-9a-f:]+$/i.test(ip) && ip.includes(":") && ip.split("::").length <= 2
}

/** Che octet / nhóm cuối khi hiển thị hoặc ghi log (SYSTEM_DESIGN §6.8). */
export function maskIp(ip: string | null) {
  if (!ip) return "—"
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + ":••••"
  const p = ip.split(".")
  return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.•••` : ip
}
