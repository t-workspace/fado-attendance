import { NextResponse, type NextRequest } from "next/server"

/** Kiểm tra lạc quan (có cookie phiên hay không) để chuyển hướng nhanh; kiểm tra thật ở server (lib/auth). */
// /api/cron: tác vụ theo lịch của Coolify, tự xác thực bằng Bearer CRON_SECRET (ADR-012)
// /sw.js, /offline.html: service worker + trang mất mạng (M16-02) — phải tải được khi chưa đăng nhập / phiên hết hạn
const PUBLIC_PATHS = ["/login", "/api/auth", "/api/health", "/api/cron", "/manifest.webmanifest", "/sw.js", "/offline.html"]

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next()
  // ADR-018: access token ở cookie (trình duyệt / PWA) hoặc header Bearer (ứng dụng khác gọi API)
  const hasToken = request.cookies.has("session") || /^Bearer\s+\S+/i.test(request.headers.get("authorization") ?? "")
  if (!hasToken) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
    const url = new URL("/login", request.url)
    url.searchParams.set("returnTo", pathname + search)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
}
