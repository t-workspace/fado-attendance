import "server-only"
import ExcelJS from "exceljs"
import { formatDateTime } from "@/lib/format"
import { localTime } from "@/lib/time"
import { daySymbol, type EventSourceKind } from "./engine/compute-day"
import { periodTitle } from "./engine/timesheet"
import { formatYmd, isoWeekday, isWeekend } from "./engine/workday"
import { DAY_STATUS } from "./labels"
import type { Timesheet } from "./timesheet"

/**
 * API-043 / FR-037 — file Excel bảng công 2 sheet theo PROPOSAL Phụ lục A.13 (STYLE_DESIGN §9.5): "Bảng công", "Chi tiết".
 * Dữ liệu lấy từ `timesheet()` — cùng hàm với SCR-015 nên số khớp màn hình (AC-112). Kỳ công 28 → 27 (BR-036);
 * thêm cột Công ty, Phòng ban, Vị trí (FR-048).
 */

const SOURCE_LABEL: Record<EventSourceKind, string> = {
  PASSKEY: "Passkey", DEVICE_EXCEPTION: "Ngoại lệ thiết bị", CORRECTION: "Bù công", INCIDENT: "Sự cố",
}
const WD = ["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const GRAY: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } }
const HEAD: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F6" } }
const TOTALS = [
  "Tổng công", "Ngày phép", "Số lần đi muộn", "Số lần về sớm", "Tổng phút thiếu", "Tổng phút dư", "Số lần bù công",
  "Ngày làm ngày nghỉ (LC)", "Phút tăng ca ngày nghỉ (TC)",
]

export const exportFileName = (month: string) => `bang-cong-ky-${month}.xlsx`
const ORG = ["Công ty", "Phòng ban", "Vị trí"]
const org = (u: Timesheet["rows"][number]["user"]) => [u.company ?? "", u.department ?? "", u.position ?? ""]

export async function timesheetWorkbook(sheet: Timesheet, input: { exportedAt: Date; timeZone: string }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "Fado Attendance"
  wb.created = input.exportedAt
  const title = `Bảng công ${periodTitle(sheet.month)} — xuất lúc ${formatDateTime(input.exportedAt, input.timeZone)}`

  // ===== Sheet 1 — "Bảng công": mỗi dòng một nhân viên, cột ngày 28 → 27, T7 / CN tô xám, cột tổng cuối dòng =====
  const s1 = wb.addWorksheet("Bảng công", { views: [{ state: "frozen", xSplit: 2 + ORG.length, ySplit: 3 }] })
  s1.addRow([title]).font = { bold: true, size: 13 }
  const head = s1.addRow(["Mã NV", "Họ tên", ...ORG, ...sheet.dates.map((d) => Number(d.slice(8))), ...TOTALS])
  const wdRow = s1.addRow(["", "", ...ORG.map(() => ""), ...sheet.dates.map((d) => WD[isoWeekday(d)]), ...TOTALS.map(() => "")])
  for (const r of [head, wdRow]) {
    r.font = { bold: true }
    r.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    r.eachCell((c) => (c.fill = HEAD))
  }
  for (const row of sheet.rows) {
    const s = row.summary
    const r = s1.addRow([
      row.user.employeeCode ?? "", row.user.fullName, ...org(row.user),
      ...row.days.map((d) => (d ? daySymbol(d) : "")),
      s.credit, s.leaveDays, s.lateCount, s.earlyCount, s.missingMinutes, s.overtimeMinutes, s.correctionCount,
      s.offdayShiftDays, s.offdayOtMinutes,
    ])
    r.alignment = { horizontal: "center" }
    for (let c = 2; c <= 2 + ORG.length; c++) r.getCell(c).alignment = { horizontal: "left" }
  }
  const firstDayCol = 3 + ORG.length
  sheet.dates.forEach((d, i) => {
    const col = s1.getColumn(firstDayCol + i)
    col.width = 6
    if (isWeekend(d)) col.eachCell((c, rowNo) => rowNo > 1 && (c.fill = GRAY))
  })
  const totalCol = firstDayCol + sheet.dates.length
  TOTALS.forEach((_, i) => {
    const col = s1.getColumn(totalCol + i)
    col.width = 11
    if (i < 2) col.numFmt = "0.0"
  })
  s1.getColumn(1).width = 10
  s1.getColumn(2).width = 26
  ORG.forEach((_, i) => (s1.getColumn(3 + i).width = 18))
  s1.getRow(2).height = 30

  // ===== Sheet 2 — "Chi tiết": mỗi dòng một người một ngày =====
  const s2 = wb.addWorksheet("Chi tiết", { views: [{ state: "frozen", ySplit: 2 }] })
  s2.addRow([title]).font = { bold: true, size: 13 }
  const h2 = s2.addRow(["Mã NV", "Họ tên", ...ORG, "Ngày", "Thứ", "Giờ vào", "Giờ ra", "Phút làm thực", "Ký hiệu", "Công", "Trạng thái", "Nguồn", "Ghi chú"])
  h2.font = { bold: true }
  h2.eachCell((c) => (c.fill = HEAD))
  const tz = input.timeZone
  for (const row of sheet.rows) {
    row.days.forEach((d, i) => {
      if (!d || (!d.symbol && !d.inAt && !d.outAt)) return
      const date = sheet.dates[i]!
      const sources = [...new Set([d.inSource, d.outSource].filter((x): x is EventSourceKind => !!x).map((x) => SOURCE_LABEL[x]))]
      const notes = [
        d.calendarName, d.wfh ? "Làm việc tại nhà" : null,
        d.late && d.lateMinutes ? `Đi muộn ${d.lateMinutes} phút` : null, d.early ? `Về sớm ${d.earlyMinutes} phút` : null,
        d.offdayMinutes ? `Tăng ca ${d.offdayMinutes} phút` : null, d.after20h ? "Ra sau giờ đóng chấm" : null,
      ].filter(Boolean)
      s2.addRow([
        row.user.employeeCode ?? "", row.user.fullName, ...org(row.user), formatYmd(date, false), WD[isoWeekday(date)],
        d.inAt ? localTime(d.inAt, tz) : "", d.outAt ? localTime(d.outAt, tz) : "", d.workMinutes ?? "",
        daySymbol(d), d.credit, DAY_STATUS[d.status].label, sources.join(" / "), notes.join("; "),
      ])
    })
  }
  ;[10, 26, 18, 18, 18, 12, 6, 9, 9, 13, 10, 7, 20, 22, 30].forEach((w, i) => (s2.getColumn(i + 1).width = w))
  s2.getColumn(9 + ORG.length).numFmt = "0.0"

  return Buffer.from(await wb.xlsx.writeBuffer())
}
