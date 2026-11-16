import { NextResponse, type NextRequest } from "next/server"
import { db } from "@/lib/db"
import { devLoginEnabled } from "@/lib/env"
import { safeReturnTo } from "@/lib/oidc"
import { createSession } from "@/lib/session"

const DEV_USERS = ["employee", "employee2", "newbie", "manager", "bod", "hr", "admin", "solace"] as const

/**
 * Đăng nhập thử theo vai trò — CHỈ cho máy làm việc (DEV_LOGIN=1, không phải production).
 * Dùng người dùng giả do `pnpm db:seed` tạo ("dev:*"). Production luôn trả 404.
 */
export async function GET(request: NextRequest) {
  if (!devLoginEnabled()) return new NextResponse("Not found", { status: 404 })
  const as = request.nextUrl.searchParams.get("as") as (typeof DEV_USERS)[number] | null
  if (!as || !DEV_USERS.includes(as)) return NextResponse.redirect(new URL("/login?error=dev_user", request.url))
  const user = await db.user.findUnique({ where: { ssoSubject: `dev:${as}` } })
  if (!user) return NextResponse.redirect(new URL("/login?error=dev_seed_missing", request.url))
  await createSession(user.id)
  return NextResponse.redirect(new URL(safeReturnTo(request.nextUrl.searchParams.get("returnTo")), request.url))
}
