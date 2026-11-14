import { NextResponse, type NextRequest } from "next/server"
import { monthBounds } from "@/features/attendance/engine/timesheet"
import { timesheet } from "@/features/attendance/timesheet"
import { exportFileName, timesheetWorkbook } from "@/features/attendance/timesheet-excel"
import { writeAudit } from "@/lib/audit"
import { getCurrentUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { hasRole } from "@/lib/rbac"
import { localDate } from "@/lib/time"

/** API-043 — `GET /api/timesheet/export?month=YYYY-MM` → file Excel 2 sheet (FR-037; PER-011 chỉ HR, BR-032). */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
  if (!hasRole(user, "HR")) return NextResponse.json({ ok: false, error: { code: "FORBIDDEN", message: "Bạn không có quyền xem bảng công" } }, { status: 403 })

  const now = new Date()
  const month = request.nextUrl.searchParams.get("month") ?? localDate(now, env.APP_TIMEZONE).slice(0, 7)
  if (!monthBounds(month)) return NextResponse.json({ ok: false, error: { code: "VALIDATION_ERROR", message: "Tháng không hợp lệ" } }, { status: 400 })

  const sheet = await timesheet(db, { month, today: localDate(now, env.APP_TIMEZONE), timeZone: env.APP_TIMEZONE })
  const file = await timesheetWorkbook(sheet, { exportedAt: now, timeZone: env.APP_TIMEZONE })
  await writeAudit(db, { actorId: user.id, action: "timesheet.export", targetType: "timesheet", after: { month, rows: sheet.rows.length } }).catch(
    (e) => console.error("audit", e),
  )
  const name = exportFileName(month)
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  })
}
