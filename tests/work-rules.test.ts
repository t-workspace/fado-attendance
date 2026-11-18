/**
 * Unit test — Epic M12 (PO 14/11/2026): giờ làm 08:30–17:30, khung chấm 07:30–20:00 (M12-02), hạn vào muộn = nửa buổi sáng
 * (M12-03), chặn chấm ngoài khung (M12-04), Thứ 7 14/11 là ngày làm việc (M12-01).
 */
import { describe, expect, it } from "vitest"
import { computeDay, type DayEvent } from "@/features/attendance/engine/compute-day"
import {
  checkWindowError, DEFAULT_WORK_RULES, defaultRulesFor, LEGACY_WORK_RULES, V2_WORK_RULES, workMinutesBetween, workRulesError,
  type WorkRules,
} from "@/features/attendance/engine/work-minutes"
import { isWorkday } from "@/features/attendance/engine/workday"
import { correctionError } from "@/features/requests/engine/requests"
import { streakEffect } from "@/features/rewards/engine/streak"

const TZ = "Asia/Ho_Chi_Minh"
const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
const ev = (kind: "IN" | "OUT", date: string, t: string): DayEvent => ({ kind, occurredAt: new Date(`${date}T${t}:00+07:00`), source: "PASSKEY" })
const day = (date: string, inT: string | null, outT: string | null, rules?: WorkRules) =>
  computeDay({
    date, today: "2026-11-30", timeZone: TZ, rules,
    events: [...(inT ? [ev("IN", date, inT)] : []), ...(outT ? [ev("OUT", date, outT)] : [])],
  })

describe("M12-02 — giờ làm theo quy định 08:30–17:30 (từ 14/11/2026)", () => {
  it("bộ 14/11 → 18/11: chấm 07:30–20:00, làm 08:30–17:30, nghỉ trưa 12:00–13:00, hạn vào muộn 10:15 (nửa buổi sáng)", () => {
    expect(V2_WORK_RULES).toEqual({
      checkOpen: hm("07:30"), workStart: hm("08:30"), lateLimit: hm("10:15"), lunchStart: hm("12:00"), lunchEnd: hm("13:00"),
      workEnd: hm("17:30"), checkClose: hm("20:00"),
    })
    expect(workRulesError(V2_WORK_RULES)).toBeNull()
    expect(workRulesError(DEFAULT_WORK_RULES)).toBeNull()
    expect(workRulesError(LEGACY_WORK_RULES)).toBeNull()
  })

  it("vào 08:30 đúng giờ; 08:31 đi muộn; ngày trước 14/11 giữ đúng giờ ≤ 09:00 (không tính lại)", () => {
    expect(day("2026-11-16", "08:30", "17:30")).toMatchObject({ status: "ON_TIME", credit: 1, symbol: "X", onTime: true })
    expect(day("2026-11-16", "08:31", "17:31")).toMatchObject({ status: "LATE", credit: 1, symbol: "M", late: true })
    expect(day("2026-11-13", "09:00", "18:00")).toMatchObject({ status: "ON_TIME", credit: 1 })
    expect(defaultRulesFor("2026-11-13")).toBe(LEGACY_WORK_RULES)
    expect(defaultRulesFor("2026-11-14")).toBe(V2_WORK_RULES)
    expect(defaultRulesFor("2026-11-19")).toBe(DEFAULT_WORK_RULES)
  })

  it("phút làm chỉ tính trong khung chấm, trừ nghỉ trưa; HR đổi khung → tính theo khung mới", () => {
    expect(workMinutesBetween(hm("07:00"), hm("16:30"), V2_WORK_RULES).minutes).toBe(480) // tính từ 07:30
    const custom = { ...V2_WORK_RULES, checkOpen: hm("08:00"), checkClose: hm("19:00") }
    expect(workMinutesBetween(hm("07:30"), hm("19:30"), custom)).toEqual({ minutes: 600, after20h: true })
  })

  it("HR đặt giờ khác (08:00–17:00, hạn muộn 10:00) → đúng giờ / đi muộn theo giờ mới", () => {
    const r: WorkRules = { ...V2_WORK_RULES, workStart: hm("08:00"), lateLimit: hm("10:00"), workEnd: hm("17:00") }
    expect(workRulesError(r)).toBeNull()
    expect(day("2026-11-16", "08:00", "17:00", r)).toMatchObject({ status: "ON_TIME" })
    expect(day("2026-11-16", "08:05", "17:05", r)).toMatchObject({ status: "LATE" })
    expect(day("2026-11-16", "10:01", "19:01", r)).toMatchObject({ status: "HALF", tooLate: true })
  })

  it("kiểm bộ giờ HR nhập: thứ tự mốc, 8 tiếng, khung chấm bao giờ làm", () => {
    expect(workRulesError({ ...DEFAULT_WORK_RULES, checkOpen: hm("08:45") })?.field).toBe("checkOpen")
    expect(workRulesError({ ...DEFAULT_WORK_RULES, lateLimit: hm("08:30") })?.field).toBe("lateLimit")
    expect(workRulesError({ ...DEFAULT_WORK_RULES, lateLimit: hm("12:30") })?.message).toMatch(/trong buổi sáng/)
    expect(workRulesError({ ...DEFAULT_WORK_RULES, workEnd: hm("17:00") })?.message).toMatch(/đúng 8 tiếng \(đang là 7 giờ 30 phút\)/)
    expect(workRulesError({ ...DEFAULT_WORK_RULES, checkClose: hm("17:00") })?.field).toBe("checkClose")
    expect(workRulesError({ ...DEFAULT_WORK_RULES, lunchEnd: hm("12:00") })?.field).toBe("lunchEnd")
  })
})

describe("M12-03 — đi muộn tối đa nửa buổi sáng", () => {
  it("vào 10:15 là đi muộn (ở lại đủ 8 tiếng vẫn 1 công); 10:16 là vào quá muộn → ½ dù ở lại 8 tiếng", () => {
    expect(day("2026-11-16", "10:15", "19:15")).toMatchObject({ status: "LATE", credit: 1, tooLate: false })
    const d = day("2026-11-16", "10:16", "19:16")
    expect(d).toMatchObject({ status: "HALF", credit: 0.5, symbol: "½", late: true, tooLate: true, workMinutes: 480 })
    expect(streakEffect(d)).toBe("BREAK")
  })

  it("vào quá muộn và làm dưới 4 tiếng → V, 0 công; nghỉ phép buổi sáng rồi vào buổi chiều → P½ như cũ", () => {
    expect(day("2026-11-16", "13:00", "16:00")).toMatchObject({ status: "SHORT", credit: 0, symbol: "V" })
    const pm = computeDay({ date: "2026-11-16", today: "2026-11-30", timeZone: TZ, leave: "HALF", events: [ev("IN", "2026-11-16", "13:00"), ev("OUT", "2026-11-16", "17:30")] })
    expect(pm).toMatchObject({ status: "LEAVE_HALF", credit: 0.5, symbol: "P½" })
  })
})

describe("M12-04 — chỉ chấm trong khung giờ", () => {
  it("bộ 14/11: trước 07:30 / sau 20:00 bị chặn (Ngoài thời gian làm việc), trong khung được", () => {
    expect(checkWindowError(hm("07:29"), V2_WORK_RULES)).toBe("Ngoài thời gian làm việc — chấm công được từ 07:30–20:00")
    expect(checkWindowError(hm("07:30"), V2_WORK_RULES)).toBeNull()
    expect(checkWindowError(hm("20:00"), V2_WORK_RULES)).toBeNull()
    expect(checkWindowError(hm("20:01"), V2_WORK_RULES)).toMatch(/Ngoài thời gian làm việc/)
    expect(checkWindowError(hm("00:42"), V2_WORK_RULES)).not.toBeNull()
  })

  it("đơn bù công dùng khung chấm của ngày đó", () => {
    const base = { workDate: "2026-11-16", today: "2026-11-17", nowMinute: 600, isWorkday: (d: string) => isWorkday(d, null) }
    expect(correctionError({ ...base, inTime: "07:45", outTime: null, window: { open: hm("08:00"), close: hm("19:00") } })).toBe("Giờ phải trong 08:00–19:00")
    expect(correctionError({ ...base, inTime: "07:45", outTime: null })).toBeNull()
  })
})

describe("M12-01 — Thứ 7 14/11/2026 là ngày làm việc", () => {
  it("14/11 tính công như ngày thường; 07/11 vẫn là ngày nghỉ", () => {
    expect(isWorkday("2026-11-14", null)).toBe(true)
    expect(isWorkday("2026-11-07", null)).toBe(false)
    expect(day("2026-11-14", "08:20", "17:30")).toMatchObject({ workday: true, status: "ON_TIME", credit: 1 })
  })
})
