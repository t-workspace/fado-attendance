import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { clientIpFrom } from "@/lib/client-ip"
import { env } from "@/lib/env"

export const dynamic = "force-dynamic"

/**
 * API-020 — IP mà server thấy (chẩn đoán T-02): mở từ Wi-Fi văn phòng trên bản thật để lấy IP cho danh sách
 * office_networks (Q-17) và kiểm TRUSTED_PROXY_HOPS. So khớp ALLOW/BLOCK thêm ở M2-01 (FR-010).
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
  const ip = clientIpFrom(request.headers.get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS)
  return NextResponse.json({ ip, trustedHops: env.TRUSTED_PROXY_HOPS, matched: "NOT_CONFIGURED" })
}
