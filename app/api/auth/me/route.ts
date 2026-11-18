import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"

/** API-072 — người dùng của access token hiện tại (cookie hoặc Bearer): vai trò, quyền — để ứng dụng khác / PWA kiểm phân quyền. */
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
  const { id, email, fullName, roles, permissions, attendanceExempt } = user
  return NextResponse.json({ ok: true, data: { id, email, fullName, roles, permissions, attendanceExempt } }, { headers: { "Cache-Control": "no-store" } })
}
