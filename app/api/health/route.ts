import { NextResponse } from "next/server"
import { db } from "@/lib/db"

export const dynamic = "force-dynamic"

/** API-054 — Coolify healthcheck: ứng dụng sống và nói chuyện được với database. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`
    return NextResponse.json({ status: "ok" })
  } catch {
    return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503 })
  }
}
