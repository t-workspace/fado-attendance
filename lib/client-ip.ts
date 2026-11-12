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
  return parts.length >= trustedHops ? parts[parts.length - trustedHops]! : fallback
}

/** Che octet / nhóm cuối khi hiển thị hoặc ghi log (SYSTEM_DESIGN §6.8). */
export function maskIp(ip: string | null) {
  if (!ip) return "—"
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + ":••••"
  const p = ip.split(".")
  return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.•••` : ip
}
