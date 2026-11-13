import { timingSafeEqual } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { purgeSelfies } from "@/features/attendance/selfie"
import { db } from "@/lib/db"
import { env, selfieEnabled } from "@/lib/env"

export const dynamic = "force-dynamic"

const sameSecret = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/**
 * API-024 — POST /api/cron/purge-selfies (Coolify scheduled task hằng ngày 02:00, ADR-012): xoá ảnh selfie quá 60 ngày
 * (BR-020, AC-080) và object mồ côi. Xác thực: header `Authorization: Bearer $CRON_SECRET` (so sánh hằng thời gian).
 */
export async function POST(request: NextRequest) {
  if (!env.CRON_SECRET) return NextResponse.json({ ok: false, error: { code: "NOT_CONFIGURED" } }, { status: 503 })
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  if (!sameSecret(token, env.CRON_SECRET)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
  if (!selfieEnabled()) return NextResponse.json({ ok: true, data: { deleted: 0, orphans: 0, skipped: "storage chưa cấu hình" } })
  try {
    return NextResponse.json({ ok: true, data: await purgeSelfies(db) })
  } catch (e) {
    console.error("[API-024] xoá selfie thất bại", e)
    return NextResponse.json({ ok: false, error: { code: "INTERNAL" } }, { status: 500 })
  }
}
