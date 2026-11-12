import { NextResponse, type NextRequest } from "next/server"

/** Kiểm tra lạc quan (có cookie phiên hay không) để chuyển hướng nhanh; kiểm tra thật ở server (lib/auth). */
const PUBLIC_PATHS = ["/login", "/api/auth", "/api/health", "/manifest.webmanifest"]

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next()
  if (!request.cookies.has("session")) {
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
