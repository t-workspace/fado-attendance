/**
 * Unit test — quy tắc chấm công v3 (PO 18/11/2026, áp dụng từ 19/11/2026 — M14):
 * công theo buổi (sáng 08:30–12:00, chiều 13:00–17:30, mỗi buổi 0,5), đi muộn / về sớm chỉ đánh dấu, bỏ hạn vào muộn 10:15,
 * phút làm tính từ 08:30, khung chấm 05:00–24:00 ("Ngoài thời gian làm việc"), làm ngày nghỉ có đơn (BR-038),
 * ❄️ đóng băng chuỗi 1 lần/tháng (BR-013 sửa).
 */
import { describe, expect, it } from "vitest"
import { computeDay, type DayEvent, type DayInput } from "@/features/attendance/engine/compute-day"
import { summarizeMonth } from "@/features/attendance/engine/timesheet"
import {
  checkWindowError, checkWindowLabel, DEFAULT_WORK_RULES, defaultRulesFor, RULES_V3_FROM, withoutLateLimit, workRulesError,
} from "@/features/attendance/engine/work-minutes"
import { offdayError } from "@/features/requests/engine/requests"
import { computeStreak, type StreakConfig, type StreakDayInput } from "@/features/rewards/engine/streak"

const TZ = "Asia/Ho_Chi_Minh"
const MON = "2026-11-23" // Thứ 2, quy tắc v3
const SUN = "2026-11-22" // Chủ nhật
const AFTER = "2026-11-30"
const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
const ev = (kind: "IN" | "OUT", date: string, t: string, source: DayEvent["source"] = "PASSKEY"): DayEvent => ({
  kind, occurredAt: new Date(`${date}T${t}:00+07:00`), source,
})
const day = (inT: string | null, outT: string | null, extra: Partial<DayInput> = {}) => {
  const date = extra.date ?? MON
  return computeDay({
    date, today: AFTER, timeZone: TZ, ...extra,
    events: [...(inT ? [ev("IN", date, inT)] : []), ...(outT ? [ev("OUT", date, outT)] : [])],
  })
}

describe("M14-01 — khung chấm 05:00–24:00, bỏ hạn vào muộn", () => {
  it("bộ mặc định từ 19/11: chấm 05:00–23:59, làm 08:30–17:30, hạn vào muộn = nghỉ trưa (không có hiệu lực)", () => {
    expect(RULES_V3_FROM).toBe("2026-11-19")
    expect(defaultRulesFor("2026-11-19")).toBe(DEFAULT_WORK_RULES)
    expect(DEFAULT_WORK_RULES).toMatchObject({ checkOpen: hm("05:00"), checkClose: hm("23:59"), workStart: hm("08:30"), lateLimit: hm("12:00") })
    expect(workRulesError(DEFAULT_WORK_RULES)).toBeNull()
    expect(withoutLateLimit({ ...DEFAULT_WORK_RULES, lateLimit: 0 }).lateLimit).toBe(hm("12:00"))
    expect(checkWindowLabel(DEFAULT_WORK_RULES)).toBe("05:00–24:00")
  })

  it("ngoài khung → \"Ngoài thời gian làm việc\"; 05:00 và 23:59 vẫn chấm được", () => {
    expect(checkWindowError(hm("04:59"), DEFAULT_WORK_RULES)).toBe("Ngoài thời gian làm việc — chấm công được từ 05:00–24:00")
    expect(checkWindowError(hm("05:00"), DEFAULT_WORK_RULES)).toBeNull()
    expect(checkWindowError(hm("23:59"), DEFAULT_WORK_RULES)).toBeNull()
    expect(checkWindowError(hm("00:30"), DEFAULT_WORK_RULES)).not.toBeNull()
  })
})

describe("M14-02 — công theo buổi, đi muộn / về sớm chỉ đánh dấu", () => {
  it("08:30 → 17:30: Đúng giờ, 1 công, 480 phút", () => {
    expect(day("08:30", "17:30")).toMatchObject({ status: "ON_TIME", credit: 1, symbol: "X", onTime: true, workMinutes: 480, late: false, early: false })
  })

  it("câu hỏi 1 — vào 12:30, ra 17:30: buổi sáng 0, buổi chiều 0,5 và đúng giờ (vào trước 13:00)", () => {
    expect(day("12:30", "17:30")).toMatchObject({ status: "HALF", credit: 0.5, symbol: "½", late: false, lateMinutes: 0, early: false })
    // Ở lại muộn không thêm buổi sáng
    expect(day("12:30", "21:00")).toMatchObject({ status: "HALF", credit: 0.5 })
    // Vào 13:20 → buổi chiều đi muộn 20 phút, vẫn 0,5
    expect(day("13:20", "17:30")).toMatchObject({ status: "HALF", credit: 0.5, late: true, lateMinutes: 20 })
  })

  it("câu hỏi 2 — vào 08:30, ra 12:30: buổi sáng 0,5, buổi chiều 0 (ra trước 13:00)", () => {
    expect(day("08:30", "12:30")).toMatchObject({ status: "HALF", credit: 0.5, late: false, early: false, workMinutes: 210 })
    // Ra 11:30 → buổi sáng về sớm 30 phút, vẫn 0,5
    expect(day("08:30", "11:30")).toMatchObject({ status: "HALF", credit: 0.5, early: true, earlyMinutes: 30 })
  })

  it("câu hỏi 3 — đến sớm: vẫn Đúng giờ, giờ làm 8 tiếng, 1 giờ đến sớm là dư công; về trước 17:30 là Về sớm (vẫn 1 công)", () => {
    expect(day("07:30", "17:30")).toMatchObject({ status: "ON_TIME", workMinutes: 480, overtimeMinutes: 60 })
    expect(day("07:30", "16:30")).toMatchObject({ status: "EARLY_LEAVE", credit: 1, symbol: "M", early: true, earlyMinutes: 60, onTime: false, workMinutes: 420 })
  })

  it("câu hỏi 4 — ra sau 17:30 tới 23:59: giờ làm vẫn 8 tiếng, phần sau 17:30 là dư công (không tính nghỉ trưa)", () => {
    expect(day("08:30", "20:30")).toMatchObject({ status: "ON_TIME", workMinutes: 480, overtimeMinutes: 180, after20h: false })
    expect(day("08:30", "23:59")).toMatchObject({ workMinutes: 480, overtimeMinutes: 389 })
  })

  it("ra sau 12:00 vẫn chỉ đủ buổi sáng; vào trước 13:00 tính từ 13:00 — không cộng thời gian nghỉ trưa", () => {
    expect(day("08:30", "12:45")).toMatchObject({ workMinutes: 210, overtimeMinutes: 0 })
    expect(day("12:30", "17:30")).toMatchObject({ workMinutes: 270, overtimeMinutes: 0 })
    expect(day("08:00", "17:30")).toMatchObject({ workMinutes: 480, overtimeMinutes: 30 })
  })

  it("bỏ hạn vào muộn 10:15: vào 10:16 vẫn có buổi sáng → 1 công, Đi muộn 106 phút", () => {
    expect(day("10:16", "17:30")).toMatchObject({ status: "LATE", credit: 1, symbol: "M", late: true, lateMinutes: 106, tooLate: false })
  })

  it("vào sau giờ về / ra trước giờ vào → không có buổi nào: V, 0 công", () => {
    expect(day("17:45", "19:00")).toMatchObject({ status: "SHORT", credit: 0, symbol: "V" })
    expect(day("06:00", "08:20")).toMatchObject({ status: "SHORT", credit: 0 })
  })

  it("quên chấm ra vẫn V (cần đơn bù công); bù công đủ hai buổi → X·BC", () => {
    expect(day("08:30", null)).toMatchObject({ status: "MISSING_OUT", credit: 0, symbol: "V" })
    const bc = computeDay({ date: MON, today: AFTER, timeZone: TZ, events: [ev("IN", MON, "08:30", "CORRECTION"), ev("OUT", MON, "17:30", "CORRECTION")] })
    expect(bc).toMatchObject({ status: "FULL", credit: 1, suffixes: ["BC"] })
  })

  it("sửa lỗ hổng buổi sáng: nghỉ phép / WFH buổi chiều, sáng làm 08:30–12:00 → đủ phần buổi sáng", () => {
    expect(day("08:30", "12:00", { leave: "PM" })).toMatchObject({ status: "LEAVE_HALF", credit: 0.5, symbol: "P½" })
    expect(day("08:30", "12:00", { wfh: "PM" })).toMatchObject({ status: "WFH_HALF", credit: 1 })
    // Nghỉ sáng, chiều vào 13:00 → 0,5; chấm trong buổi đã nghỉ thì không tính thêm
    expect(day("13:00", "17:30", { leave: "AM" })).toMatchObject({ status: "LEAVE_HALF", credit: 0.5 })
    expect(day("08:30", "11:00", { leave: "AM" })).toMatchObject({ status: "LEAVE_HALF", credit: 0 })
  })

  it("ngày trước 19/11 giữ cách tính cũ (480 / 240 phút, hạn vào muộn 10:15)", () => {
    expect(day("10:16", "19:16", { date: "2026-11-17" })).toMatchObject({ status: "HALF", credit: 0.5, tooLate: true })
    expect(day("08:30", "12:30", { date: "2026-11-17" })).toMatchObject({ status: "SHORT", credit: 0 })
  })
})

describe("M14-04 — làm ngày nghỉ có đơn (BR-038)", () => {
  it("Chủ nhật không có đơn: có chấm cũng không tính", () => {
    expect(day("08:30", "17:30", { date: SUN })).toMatchObject({ status: "DAY_OFF", credit: 0, symbol: "" })
  })

  it("đơn Tính công: công theo buổi như ngày thường (LC)", () => {
    expect(day("08:30", "17:30", { date: SUN, offday: "SHIFT" })).toMatchObject({ status: "OFFDAY_SHIFT", credit: 1, symbol: "LC", offday: "SHIFT" })
    expect(day("08:30", "12:00", { date: SUN, offday: "SHIFT" })).toMatchObject({ status: "OFFDAY_SHIFT", credit: 0.5 })
  })

  it("đơn Tăng ca: 0 công, ghi phút làm thực từ lúc vào (TC); ngày lễ vẫn L = 1 công", () => {
    expect(day("07:00", "12:00", { date: SUN, offday: "OVERTIME" })).toMatchObject({ status: "OFFDAY_OT", credit: 0, symbol: "TC", offdayMinutes: 300 })
    const holiday = day("08:00", "17:00", { date: "2026-11-24", calendar: { kind: "HOLIDAY", name: "Lễ thử" }, offday: "OVERTIME" })
    expect(holiday).toMatchObject({ status: "OFFDAY_OT", credit: 1, offdayMinutes: 480 })
    // Chưa chấm ra → chưa tính
    expect(day("08:00", null, { date: SUN, offday: "OVERTIME" })).toMatchObject({ status: "DAY_OFF", offdayMinutes: 0 })
  })

  it("kiểm đơn: chỉ ngày nghỉ; ngày lễ chỉ chọn Tăng ca; báo sau tối đa 30 ngày", () => {
    expect(offdayError({ workDate: SUN, mode: "SHIFT", today: MON })).toBeNull()
    expect(offdayError({ workDate: MON, mode: "OVERTIME", today: MON })).toMatch(/ngày làm việc/)
    expect(offdayError({ workDate: "2026-11-24", mode: "SHIFT", today: MON, calendar: { kind: "HOLIDAY", name: "Lễ" } })).toMatch(/chọn Tăng ca/)
    expect(offdayError({ workDate: "2026-10-18", mode: "OVERTIME", today: MON })).toMatch(/tạo lùi tối đa 30 ngày/)
  })

  it("bảng công: cộng số lần về sớm, ngày LC, phút tăng ca ngày nghỉ", () => {
    const s = summarizeMonth([
      day("08:30", "16:30"),
      day("08:30", "17:30", { date: SUN, offday: "SHIFT" }),
      day("07:00", "12:00", { date: "2026-11-29", offday: "OVERTIME" }),
    ])
    expect(s).toMatchObject({ credit: 2, earlyCount: 1, offdayShiftDays: 1, offdayOtMinutes: 300 })
  })
})

describe("M14-05 — ❄️ đóng băng chuỗi 1 lần / tháng (BR-013 sửa)", () => {
  const config: StreakConfig = { streakMilestones: [{ days: 5, points: 50 }], streakCycle: 20, streakStartDays: 3, streakDailyPoints: 10 }
  const d = (date: string, status: StreakDayInput["status"]): StreakDayInput => ({ date, workday: true, status, credit: 1, suffixes: [] })

  it("lần đứt đầu tiên trong tháng (từ 19/11) được giữ chuỗi; lần thứ hai đứt", () => {
    const s = computeStreak([d("2026-11-19", "ON_TIME"), d("2026-11-20", "ON_TIME"), d("2026-11-21", "LATE"), d("2026-11-23", "ON_TIME"), d("2026-11-24", "LATE")], config)
    expect(s.marks.get("2026-11-21")).toBe("freeze")
    expect(s.frozen.has("2026-11-21")).toBe(true)
    expect(s.marks.get("2026-11-24")).toBe("break")
    expect(s.current).toBe(0)
  })

  it("chuỗi giữ qua ngày đóng băng (không cộng ngày đó); tháng mới có lượt mới", () => {
    const s = computeStreak([d("2026-11-26", "ON_TIME"), d("2026-11-27", "SHORT"), d("2026-11-28", "ON_TIME"), d("2026-12-01", "LATE")], config)
    expect(s.current).toBe(2)
    expect([...s.frozen]).toEqual(["2026-11-27", "2026-12-01"])
  })

  it("không đóng băng khi chưa có chuỗi, và không áp ngược ngày trước 19/11", () => {
    expect(computeStreak([d("2026-11-23", "LATE")], config).frozen.size).toBe(0)
    const old = computeStreak([d("2026-11-16", "ON_TIME"), d("2026-11-17", "LATE")], config)
    expect(old.marks.get("2026-11-17")).toBe("break")
  })
})
