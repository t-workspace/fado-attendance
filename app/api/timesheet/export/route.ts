import { NextResponse, type NextRequest } from "next/server"
import { periodBounds, periodOf } from "@/features/attendance/engine/timesheet"
import { timesheet } from "@/features/attendance/timesheet"
import { exportFileName, timesheetWorkbook } from "@/features/attendance/timesheet-excel"
import { writeAudit } from "@/lib/audit"
import { getCurrentUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { can } from "@/lib/permissions"
import { localDate } from "@/lib/time"

/** API-043 — `GET /api/timesheet/export?month=YYYY-MM` → file Excel 2 sheet (FR-037; PER-011 chỉ HR, BR-032). */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED" } }, { status: 401 })
  if (!can(user, "timesheet.view")) return NextResponse.json({ ok: false, error: { code: "FORBIDDEN", message: "Bạn không có quyền xem bảng công" } }, { status: 403 })

  const now = new Date()
  const today = localDate(now, env.APP_TIMEZONE)
  const sp = request.nextUrl.searchParams
  // Kỳ công 28 → 27 (BR-036); mặc định kỳ đang chạy
  const month = sp.get("month") ?? periodOf(today)
  if (!periodBounds(month)) return NextResponse.json({ ok: false, error: { code: "VALIDATION_ERROR", message: "Kỳ công không hợp lệ" } }, { status: 400 })
  const uuid = (v: string | null) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined)

  // Cùng bộ lọc với SCR-015 (ô tìm, công ty, phòng ban); không phân trang — xuất mọi người khớp lọc
  const q = sp.get("q")?.slice(0, 100) || undefined
  const sheet = await timesheet(db, {
    month, q, companyId: uuid(sp.get("company")), departmentId: uuid(sp.get("department")), today, timeZone: env.APP_TIMEZONE,
  })
  const file = await timesheetWorkbook(sheet, { exportedAt: now, timeZone: env.APP_TIMEZONE, today })
  await writeAudit(db, { actorId: user.id, action: "timesheet.export", targetType: "timesheet", after: { month, rows: sheet.rows.length, q: q ?? null, company: sp.get("company"), department: sp.get("department") } }).catch(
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
