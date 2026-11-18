import "server-only"
import ExcelJS from "exceljs"
import { formatDateTime } from "@/lib/format"
import { localTime } from "@/lib/time"
import { daySymbol, type EventSourceKind } from "./engine/compute-day"
import { dayTotals, periodTitle, type MonthSummary } from "./engine/timesheet"
import { formatYmd, isoWeekday, isWeekend } from "./engine/workday"
import { DAY_STATUS } from "./labels"
import type { Timesheet } from "./timesheet"

/**
 * API-043 / FR-037 — file Excel bảng công 2 sheet theo PROPOSAL Phụ lục A.13 (STYLE_DESIGN §9.5): "Bảng công", "Chi tiết".
 * Dữ liệu lấy từ `timesheet()` — cùng hàm với SCR-015 nên số khớp màn hình (AC-112). Kỳ công 28 → 27 (BR-036);
 * thêm cột Công ty, Phòng ban, Vị trí (FR-048).
 *
 * Cột tổng của "Bảng công" là **công thức** `SUMIFS` trên các cột số của "Chi tiết" (theo Email): mỗi dòng "Chi tiết" ghi phần
 * ngày đó đóng góp vào tổng (`dayTotals` — cùng quy tắc với `summarizeMonth`), nên HR sửa số ở "Chi tiết" thì tổng tự tính lại.
 * Ô công thức kèm sẵn kết quả (để trình xem không tính lại vẫn thấy số) và workbook bật tính lại khi mở.
 */

const SOURCE_LABEL: Record<EventSourceKind, string> = {
  PASSKEY: "Passkey", DEVICE_EXCEPTION: "Ngoại lệ thiết bị", CORRECTION: "Bù công", INCIDENT: "Sự cố",
}
const WD = ["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const GRAY: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } }
const HEAD: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F6" } }
/** Nền cột số dùng để tính tổng ở "Chi tiết" — để HR biết sửa ở đâu */
const CALC: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } }

/** Cột tổng: nhãn ở "Bảng công", nhãn cột số tương ứng ở "Chi tiết", trường của `MonthSummary` */
const TOTALS: { label: string; detail: string; key: keyof MonthSummary; decimal?: true }[] = [
  { label: "Tổng công", detail: "Công", key: "credit", decimal: true },
  { label: "Ngày phép", detail: "Phép", key: "leaveDays", decimal: true },
  { label: "Số lần đi muộn", detail: "Đi muộn", key: "lateCount" },
  { label: "Số lần về sớm", detail: "Về sớm", key: "earlyCount" },
  { label: "Tổng phút thiếu", detail: "Phút thiếu", key: "missingMinutes" },
  { label: "Tổng phút dư", detail: "Phút dư", key: "overtimeMinutes" },
  { label: "Số lần bù công", detail: "Bù công", key: "correctionCount" },
  { label: "Ngày làm ngày nghỉ (LC)", detail: "LC", key: "offdayShiftDays" },
  { label: "Phút tăng ca ngày nghỉ (TC)", detail: "Phút TC", key: "offdayOtMinutes" },
]

export const exportFileName = (month: string) => `bang-cong-ky-${month}.xlsx`
/** Email là khoá nối hai sheet (Mã NV có thể trống với người chưa onboarding) */
const ID = ["Mã NV", "Họ tên", "Email"]
const EMAIL_COL = 3
const ORG = ["Công ty", "Phòng ban", "Vị trí"]
const person = (u: Timesheet["rows"][number]["user"]) => [u.employeeCode ?? "", u.fullName, u.email, u.company ?? "", u.department ?? "", u.position ?? ""]
const DETAIL_SHEET = "Chi tiết"
const DETAIL_INFO = ["Ngày", "Thứ", "Giờ vào", "Giờ ra", "Phút làm thực", "Ký hiệu", "Trạng thái", "Nguồn"]

export async function timesheetWorkbook(sheet: Timesheet, input: { exportedAt: Date; timeZone: string; today: string }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "Fado Attendance"
  wb.created = input.exportedAt
  wb.calcProperties = { fullCalcOnLoad: true }
  const title = `Bảng công ${periodTitle(sheet.month)} — xuất lúc ${formatDateTime(input.exportedAt, input.timeZone)}`
  const lead = ID.length + ORG.length
  const s1 = wb.addWorksheet("Bảng công", { views: [{ state: "frozen", xSplit: lead, ySplit: 3 }] })
  const s2 = wb.addWorksheet(DETAIL_SHEET, { views: [{ state: "frozen", ySplit: 2 }] })

  // ===== Sheet 2 — "Chi tiết" (điền trước để biết cột): mỗi dòng một người một ngày; cột số tô vàng là nguồn của cột tổng =====
  const firstCalcCol = lead + DETAIL_INFO.length + 1
  const calcLetter = (i: number) => s2.getColumn(firstCalcCol + i).letter
  const emailLetter = s2.getColumn(EMAIL_COL).letter
  const tz = input.timeZone
  s2.addRow([`${title} · Cột tô vàng là phần mỗi ngày cộng vào cột tổng của sheet "Bảng công" — sửa ở đây thì tổng tự tính lại`]).font = { bold: true, size: 13 }
  const h2 = s2.addRow([...ID, ...ORG, ...DETAIL_INFO, ...TOTALS.map((t) => t.detail), "Ghi chú"])
  h2.font = { bold: true }
  h2.eachCell((c, col) => (c.fill = col >= firstCalcCol && col < firstCalcCol + TOTALS.length ? CALC : HEAD))
  for (const row of sheet.rows) {
    row.days.forEach((d, i) => {
      if (!d) return
      const t = dayTotals(d, input.today)
      if (!d.symbol && !d.inAt && !d.outAt && TOTALS.every((x) => !t[x.key])) return
      const date = sheet.dates[i]!
      const sources = [...new Set([d.inSource, d.outSource].filter((x): x is EventSourceKind => !!x).map((x) => SOURCE_LABEL[x]))]
      const notes = [
        d.calendarName, d.wfh ? "Làm việc tại nhà" : null,
        d.late && d.lateMinutes ? `Đi muộn ${d.lateMinutes} phút` : null, d.early ? `Về sớm ${d.earlyMinutes} phút` : null,
        d.offdayMinutes ? `Tăng ca ${d.offdayMinutes} phút` : null, d.after20h ? "Ra sau giờ đóng chấm" : null,
        date > input.today ? "Ngày chưa tới — chưa cộng vào tổng" : null,
      ].filter(Boolean)
      s2.addRow([
        ...person(row.user), formatYmd(date, false), WD[isoWeekday(date)],
        d.inAt ? localTime(d.inAt, tz) : "", d.outAt ? localTime(d.outAt, tz) : "", d.workMinutes ?? "",
        daySymbol(d), DAY_STATUS[d.status].label, sources.join(" / "),
        ...TOTALS.map((x) => t[x.key]), notes.join("; "),
      ])
    })
  }
  ;[10, 26, 28, 18, 18, 18, 12, 6, 9, 9, 13, 10, 20, 22, ...TOTALS.map(() => 10), 34].forEach((w, i) => (s2.getColumn(i + 1).width = w))
  TOTALS.forEach((x, i) => x.decimal && (s2.getColumn(firstCalcCol + i).numFmt = "0.0"))

  // ===== Sheet 1 — "Bảng công": mỗi dòng một nhân viên, cột ngày 28 → 27, T7 / CN tô xám, cột tổng (công thức) cuối dòng =====
  s1.addRow([title]).font = { bold: true, size: 13 }
  const head = s1.addRow([...ID, ...ORG, ...sheet.dates.map((d) => Number(d.slice(8))), ...TOTALS.map((t) => t.label)])
  const wdRow = s1.addRow([...ID.map(() => ""), ...ORG.map(() => ""), ...sheet.dates.map((d) => WD[isoWeekday(d)]), ...TOTALS.map(() => "")])
  for (const r of [head, wdRow]) {
    r.font = { bold: true }
    r.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    r.eachCell((c) => (c.fill = HEAD))
  }
  const firstDayCol = lead + 1
  const totalCol = firstDayCol + sheet.dates.length
  TOTALS.forEach((x, i) => {
    head.getCell(totalCol + i).note = `Công thức: cộng cột "${x.detail}" ở sheet "${DETAIL_SHEET}" theo Email`
  })
  const ref = (letter: string) => `'${DETAIL_SHEET}'!$${letter}:$${letter}`
  for (const row of sheet.rows) {
    const r = s1.addRow([...person(row.user), ...row.days.map((d) => (d ? daySymbol(d) : ""))])
    const key = `$${s1.getColumn(EMAIL_COL).letter}${r.number}`
    TOTALS.forEach((x, i) => {
      r.getCell(totalCol + i).value = { formula: `SUMIFS(${ref(calcLetter(i))},${ref(emailLetter)},${key})`, result: row.summary[x.key] }
    })
    r.alignment = { horizontal: "center" }
    for (let c = 2; c <= lead; c++) r.getCell(c).alignment = { horizontal: "left" }
  }
  sheet.dates.forEach((d, i) => {
    const col = s1.getColumn(firstDayCol + i)
    col.width = 6
    if (isWeekend(d)) col.eachCell((c, rowNo) => rowNo > 1 && (c.fill = GRAY))
  })
  TOTALS.forEach((x, i) => {
    const col = s1.getColumn(totalCol + i)
    col.width = 11
    if (x.decimal) col.numFmt = "0.0"
  })
  s1.getColumn(1).width = 10
  s1.getColumn(2).width = 26
  s1.getColumn(3).width = 28
  ORG.forEach((_, i) => (s1.getColumn(ID.length + 1 + i).width = 18))
  s1.getRow(2).height = 30

  return Buffer.from(await wb.xlsx.writeBuffer())
}
