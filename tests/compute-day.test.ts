/**
 * FR-011 tính công ngày (BR-007, BR-008, BR-031) + FR-012 ngày làm việc (BR-009) — hàm thuần `computeDay`, `workday`.
 */
import { describe, expect, it } from "vitest"
import { computeDay, daySymbol, type DayEvent, type DayInput, type EventSourceKind } from "@/features/attendance/engine/compute-day"
import { calendarKindError, formatYmd, isoWeekday, isWorkday, isYmd, workdaysPerWeek } from "@/features/attendance/engine/workday"
import { formatCredit } from "@/features/attendance/labels"
import { localDate, localTime } from "@/lib/time"

const TZ = "Asia/Ho_Chi_Minh"
const WED = "2026-11-18" // Thứ 4, ngày làm việc
const AFTER = "2026-11-30" // "hôm nay" sau ngày đang tính → ngày đã kết thúc

/** Giờ VN "HH:mm" của ngày `date` → thời điểm UTC (VN = UTC+7). */
function at(date: string, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number)
  const [y, mo, d] = date.split("-").map(Number)
  return new Date(Date.UTC(y!, mo! - 1, d!, h! - 7, m!))
}
function ev(kind: "IN" | "OUT", date: string, hhmm: string, source: EventSourceKind = "PASSKEY"): DayEvent {
  return { kind, occurredAt: at(date, hhmm), source }
}
function day(inT: string | null, outT: string | null, extra: Partial<DayInput> = {}) {
  const date = extra.date ?? WED
  const events = [...(inT ? [ev("IN", date, inT)] : []), ...(outT ? [ev("OUT", date, outT)] : [])]
  return computeDay({ date, today: AFTER, timeZone: TZ, events, ...extra })
}

describe("FR-011 phân loại ngày (BR-007, BR-008)", () => {
  it("AC-027 linh hoạt sớm: vào 08:00, ra 17:00 → 480 phút, Đúng giờ, 1 công", () => {
    expect(day("08:00", "17:00")).toMatchObject({ workMinutes: 480, status: "ON_TIME", credit: 1, symbol: "X", onTime: true })
  })

  it("AC-028 (sửa 14/11 — M12, giờ làm 08:30–17:30): vào 08:30, ra 17:30 → 480 phút, Đúng giờ; vào 09:00 → Đi muộn", () => {
    expect(day("08:30", "17:30")).toMatchObject({ workMinutes: 480, status: "ON_TIME", credit: 1, late: false })
    expect(day("09:00", "18:00")).toMatchObject({ workMinutes: 480, status: "LATE", credit: 1, late: true })
  })

  it("AC-029 đi muộn đủ giờ: vào 09:05, ra 18:10 → 485 phút, Đi muộn, 1 công", () => {
    expect(day("09:05", "18:10")).toMatchObject({ workMinutes: 485, status: "LATE", credit: 1, symbol: "M", late: true, onTime: false })
  })

  it("AC-030 vào trước 07:30: vào 07:10, ra 16:30 → giờ vào ghi 07:10, 480 phút, Đúng giờ", () => {
    const d = day("07:10", "16:30")
    expect(localTime(d.inAt!, TZ)).toBe("07:10")
    expect(d).toMatchObject({ workMinutes: 480, status: "ON_TIME" })
  })

  it("AC-031 ra sau 20:00: vào 08:30, ra 20:30 → 630 phút (tính tới 20:00), cờ Ra sau 20:00", () => {
    const d = day("08:30", "20:30")
    expect(localTime(d.outAt!, TZ)).toBe("20:30")
    expect(d).toMatchObject({ workMinutes: 630, after20h: true, status: "ON_TIME" })
  })

  it("AC-032 nửa ngày: vào 08:30, ra 13:30 → 240 phút, 0,5 công, ký hiệu ½", () => {
    const d = day("08:30", "13:30")
    expect(d).toMatchObject({ workMinutes: 240, status: "HALF", credit: 0.5, symbol: "½", missingMinutes: 240 })
    expect(formatCredit(d.credit)).toBe("0,5 công")
  })

  it("AC-033 dưới 4 tiếng: vào 08:30, ra 11:00 → 150 phút, 0 công, HR thấy số phút", () => {
    expect(day("08:30", "11:00")).toMatchObject({ workMinutes: 150, status: "SHORT", credit: 0, missingMinutes: 330 })
  })

  it("AC-034 quên chấm ra: vào 08:20, hết 23:59 không ra → Thiếu chấm ra", () => {
    expect(day("08:20", null)).toMatchObject({ status: "MISSING_OUT", credit: 0, workMinutes: null })
    // Trong ngày (chưa hết 23:59) → vẫn Đang làm
    expect(day("08:20", null, { today: WED })).toMatchObject({ status: "IN_PROGRESS" })
  })

  it("AC-035 múi giờ: server UTC, chấm vào 01:21 UTC → 08:21 giờ VN, Đúng giờ", () => {
    const inAt = new Date("2026-11-18T01:21:00Z")
    expect(localDate(inAt, TZ)).toBe(WED)
    expect(localTime(inAt, TZ)).toBe("08:21")
    const d = computeDay({
      date: WED, today: AFTER, timeZone: TZ,
      events: [{ kind: "IN", occurredAt: inAt, source: "PASSKEY" }, ev("OUT", WED, "17:30")],
    })
    expect(d).toMatchObject({ status: "ON_TIME", late: false })
    // Ngày công cắt lúc 00:00 giờ VN: 23:30 UTC ngày 17 là 06:30 ngày 18 ở VN
    expect(localDate(new Date("2026-11-17T23:30:00Z"), TZ)).toBe(WED)
  })

  it("BR-008 vắng: ngày làm việc đã qua, không chấm, không đơn → Vắng (V, 0 công); hôm nay → Chưa chấm", () => {
    expect(day(null, null)).toMatchObject({ status: "ABSENT", credit: 0, symbol: "V" })
    expect(day(null, null, { today: WED })).toMatchObject({ status: "NOT_CHECKED_IN", symbol: "" })
    expect(day(null, null, { today: "2026-11-17" })).toMatchObject({ status: "UPCOMING" })
  })

  it("BR-008 ra nhiều lần lấy lần cuối (BR-006)", () => {
    const d = computeDay({
      date: WED, today: AFTER, timeZone: TZ,
      events: [ev("IN", WED, "08:30"), ev("OUT", WED, "12:00"), ev("OUT", WED, "17:45")],
    })
    expect(localTime(d.outAt!, TZ)).toBe("17:45")
    expect(d).toMatchObject({ workMinutes: 495, status: "ON_TIME" })
  })

  it("BR-008 đủ giờ qua bù công → Đủ công (không Đúng giờ), ký hiệu X·BC; sự cố → X·SC", () => {
    const d = computeDay({ date: WED, today: AFTER, timeZone: TZ, events: [ev("IN", WED, "08:30", "CORRECTION"), ev("OUT", WED, "17:30")] })
    expect(d).toMatchObject({ status: "FULL", credit: 1, onTime: false })
    expect(daySymbol(d)).toBe("X·BC")
    const s = computeDay({ date: WED, today: AFTER, timeZone: TZ, events: [ev("IN", WED, "08:30", "INCIDENT"), ev("OUT", WED, "17:30", "INCIDENT")] })
    expect(daySymbol(s)).toBe("X·SC")
  })

  it("BR-023 chấm hộ: người không có máy phù hợp → Đúng giờ (X·CH); người khác → Đủ công", () => {
    const events = [ev("IN", WED, "08:20", "PROXY"), ev("OUT", WED, "17:30")]
    expect(computeDay({ date: WED, today: AFTER, timeZone: TZ, events, noSuitableDevice: true })).toMatchObject({ status: "ON_TIME", onTime: true })
    const e = computeDay({ date: WED, today: AFTER, timeZone: TZ, events })
    expect(e).toMatchObject({ status: "FULL", credit: 1, onTime: false })
    expect(daySymbol(e)).toBe("X·CH")
  })

  it("BR-008 ngoại lệ thiết bị là chấm hợp lệ → Đúng giờ", () => {
    const events = [ev("IN", WED, "08:20", "DEVICE_EXCEPTION"), ev("OUT", WED, "17:30", "DEVICE_EXCEPTION")]
    expect(computeDay({ date: WED, today: AFTER, timeZone: TZ, events })).toMatchObject({ status: "ON_TIME" })
  })

  it("UC-005 E1 giờ ra trước giờ vào → Cần HR kiểm tra, 0 công", () => {
    const events = [ev("IN", WED, "09:00", "CORRECTION"), ev("OUT", WED, "08:00", "CORRECTION")]
    expect(computeDay({ date: WED, today: AFTER, timeZone: TZ, events })).toMatchObject({ status: "NEEDS_REVIEW", credit: 0 })
  })

  it("đi muộn và chỉ làm nửa ngày → Nửa ngày (0,5 công), vẫn đánh dấu muộn", () => {
    expect(day("09:30", "15:00")).toMatchObject({ status: "HALF", credit: 0.5, late: true })
  })

  it("đơn phép / công tác đã duyệt (M9): P, P½, CT", () => {
    expect(day(null, null, { leave: "FULL" })).toMatchObject({ status: "LEAVE", symbol: "P", credit: 0 })
    expect(day("08:30", "13:30", { leave: "HALF" })).toMatchObject({ status: "LEAVE_HALF", symbol: "P½", credit: 0.5 })
    expect(day(null, null, { trip: true })).toMatchObject({ status: "TRIP", symbol: "CT", credit: 1 })
  })
})

describe("FR-012 lịch làm việc (BR-009)", () => {
  it("AC-036 Admin khai 01/01/2027 là ngày lễ, nhân viên không chấm → Lễ, không phải Vắng", () => {
    const d = computeDay({ date: "2027-01-01", today: "2027-01-04", timeZone: TZ, events: [], calendar: { kind: "HOLIDAY", name: "Tết Dương lịch" } })
    expect(d).toMatchObject({ workday: false, status: "HOLIDAY", symbol: "L", credit: 1, calendarName: "Tết Dương lịch" })
    // Không có trong lịch thì cùng ngày đó (Thứ 6) là Vắng
    expect(computeDay({ date: "2027-01-01", today: "2027-01-04", timeZone: TZ, events: [] })).toMatchObject({ status: "ABSENT" })
  })

  it("AC-037 (sửa 14/11 — T2–T7) Admin khai một Chủ nhật là ngày làm bù, chấm 08:20–17:30 → tính như ngày làm việc, Đúng giờ", () => {
    const sat = "2026-11-22"
    expect(isoWeekday(sat)).toBe(7)
    const d = computeDay({
      date: sat, today: AFTER, timeZone: TZ, calendar: { kind: "MAKEUP_WORKDAY", name: "Làm bù" },
      events: [ev("IN", sat, "08:20"), ev("OUT", sat, "17:30")],
    })
    expect(d).toMatchObject({ workday: true, status: "ON_TIME", credit: 1, workMinutes: 490 })
  })

  it("AC-038 Chủ nhật không phải ngày làm bù, chấm vào 09:00 → ghi nhận, 0 công", () => {
    const sun = "2026-11-29"
    const d = computeDay({ date: sun, today: AFTER, timeZone: TZ, events: [ev("IN", sun, "09:00")] })
    expect(d).toMatchObject({ workday: false, status: "DAY_OFF", credit: 0, symbol: "", onTime: false })
    expect(localTime(d.inAt!, TZ)).toBe("09:00") // giờ thật vẫn ghi nhận
  })

  it("BR-009 (sửa 14/11, M12-01) ngày làm việc: T2–T7 từ 14/11/2026 (trước đó T2–T6) trừ lễ / nghỉ bù, cộng làm bù", () => {
    expect(isWorkday("2026-11-16")).toBe(true) // Thứ 2
    expect(isWorkday("2026-11-14")).toBe(true) // Thứ 7 14/11 (M12-01)
    expect(isWorkday("2026-11-07")).toBe(false) // Thứ 7 trước 14/11
    expect(isWorkday("2026-11-21")).toBe(true) // Thứ 7 từ 16/11
    expect(isWorkday("2026-11-22")).toBe(false) // Chủ nhật
    expect(isWorkday("2026-11-24", { kind: "HOLIDAY", name: "Ngày Văn hóa Việt Nam" })).toBe(false)
    expect(isWorkday("2027-02-10", { kind: "COMPENSATORY_OFF", name: "Nghỉ bù" })).toBe(false)
    expect(isWorkday("2026-11-07", { kind: "MAKEUP_WORKDAY", name: "Làm bù" })).toBe(true)
    expect(isWorkday("2026-11-21", { kind: "COMPENSATORY_OFF", name: "Nghỉ bù" })).toBe(false)
    expect(workdaysPerWeek("2026-11-07")).toBe(5)
    expect(workdaysPerWeek("2026-11-14")).toBe(6)
    expect(workdaysPerWeek("2026-11-16")).toBe(6)
  })

  it("loại ngày phải khớp thứ (giống CHECK của database); định dạng ngày", () => {
    expect(calendarKindError("2026-11-11", "MAKEUP_WORKDAY")).toMatch(/Thứ 7 hoặc Chủ nhật/) // trước 16/11
    expect(calendarKindError("2026-11-07", "COMPENSATORY_OFF")).toMatch(/Thứ 2 đến Thứ 6/)
    expect(calendarKindError("2026-11-14", "COMPENSATORY_OFF")).toBeNull() // Thứ 7 từ 14/11
    expect(calendarKindError("2026-11-21", "MAKEUP_WORKDAY")).toMatch(/phải là Chủ nhật/) // Thứ 7 từ 16/11
    expect(calendarKindError("2026-11-21", "COMPENSATORY_OFF")).toBeNull()
    expect(calendarKindError("2026-11-22", "COMPENSATORY_OFF")).toMatch(/Thứ 2 đến Thứ 7/)
    expect(calendarKindError("2026-11-22", "MAKEUP_WORKDAY")).toBeNull()
    expect(calendarKindError("2026-11-21", "HOLIDAY")).toBeNull()
    expect(isYmd("2026-02-30")).toBe(false)
    expect(isYmd("2026-11-24")).toBe(true)
    expect(formatYmd("2026-11-24")).toBe("Thứ 3, 24/11/2026")
  })
})
