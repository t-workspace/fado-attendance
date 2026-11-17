/**
 * Unit test — M9-01 / M9-07: quy tắc đơn nghỉ phép (BR-025) và đơn làm việc tại nhà (BR-033, PO 14/11/2026);
 * ngày WFH / công tác với chuỗi (BR-013) và hạng (BR-015) — sửa 16/11: không chấm, ghi đủ giờ làm; dải 🔥 T2–T7 (BR-009 sửa 14/11).
 */
import { describe, expect, it } from "vitest"
import { computeDay } from "@/features/attendance/engine/compute-day"
import { coversSession, partsOverlap, rangeError, requestsOverlap, sessionOf } from "@/features/requests/engine/requests"
import { computeStreak, streakEffect } from "@/features/rewards/engine/streak"
import { tierStats } from "@/features/rewards/engine/tier"
import { weekStrip } from "@/features/rewards/streak"

const TZ = "Asia/Ho_Chi_Minh"
const TODAY = "2026-11-18" // Thứ 4
const at = (date: string, hm: string) => new Date(`${date}T${hm}:00+07:00`)
const ev = (kind: "IN" | "OUT", date: string, hm: string) => ({ kind, occurredAt: at(date, hm), source: "PASSKEY" as const })

describe("BR-025 / BR-033 — khoảng ngày và trùng buổi", () => {
  it("sáng + chiều không trùng; cả ngày trùng mọi buổi", () => {
    expect(partsOverlap("AM", "PM")).toBe(false)
    expect(partsOverlap("AM", "AM")).toBe(true)
    expect(partsOverlap("FULL", "PM")).toBe(true)
    expect(requestsOverlap({ from: "2026-11-20", to: "2026-11-20", part: "AM" }, { from: "2026-11-20", to: "2026-11-20", part: "PM" })).toBe(false)
    expect(requestsOverlap({ from: "2026-11-19", to: "2026-11-21", part: "FULL" }, { from: "2026-11-21", to: "2026-11-21", part: "PM" })).toBe(true)
    expect(requestsOverlap({ from: "2026-11-19", to: "2026-11-20", part: "FULL" }, { from: "2026-11-21", to: "2026-11-21", part: "AM" })).toBe(false)
  })

  it("buổi theo giờ VN: trước 12:00 là sáng, từ 12:00 là chiều", () => {
    expect(sessionOf(11 * 60 + 59)).toBe("AM")
    expect(sessionOf(12 * 60)).toBe("PM")
    expect(coversSession("FULL", "PM")).toBe(true)
    expect(coversSession("AM", "PM")).toBe(false)
    expect(coversSession("PM", "PM")).toBe(true)
  })

  it("kiểm khoảng ngày: nửa ngày một ngày, WFH không lùi ngày, nghỉ lùi tối đa 30 ngày, tối đa 32 ngày / đơn", () => {
    const base = { today: TODAY }
    expect(rangeError({ ...base, kind: "WFH", from: "2026-11-20", to: "2026-11-20", part: "AM" })).toBeNull()
    expect(rangeError({ ...base, kind: "WFH", from: "2026-11-20", to: "2026-11-21", part: "AM" })).toMatch(/một ngày/)
    expect(rangeError({ ...base, kind: "WFH", from: "2026-11-17", to: "2026-11-17", part: "FULL" })).toMatch(/từ hôm nay/)
    expect(rangeError({ ...base, kind: "LEAVE", from: "2026-11-17", to: "2026-11-17", part: "FULL" })).toBeNull()
    expect(rangeError({ ...base, kind: "LEAVE", from: "2026-10-01", to: "2026-10-01", part: "FULL" })).toMatch(/lùi tối đa/)
    expect(rangeError({ ...base, kind: "LEAVE", from: "2026-11-21", to: "2026-11-20", part: "FULL" })).toMatch(/trước hoặc bằng/)
    expect(rangeError({ ...base, kind: "LEAVE", from: "2026-11-20", to: "2026-12-25", part: "FULL" })).toMatch(/tối đa 32 ngày/)
    expect(rangeError({ ...base, kind: "LEAVE", from: "2026-02-30", to: "2026-03-01", part: "FULL" })).toMatch(/không hợp lệ/)
  })
})

describe("BR-033 / BR-026 (sửa 16/11) — ngày WFH, công tác đã duyệt: không chấm, ghi đủ giờ làm", () => {
  const hm = (d: Date | null) => d && d.toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false })

  it("WFH cả ngày: 1 công, ký hiệu WFH, giờ 08:30–17:30, 480 phút; lần chấm (nếu có) bị bỏ qua; ngày chưa tới cũng ghi", () => {
    const d = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [ev("IN", TODAY, "10:30")], wfh: "FULL" })
    expect(d).toMatchObject({ status: "WFH", credit: 1, symbol: "WFH", workMinutes: 480, late: false, wfh: true, suffixes: [] })
    expect([hm(d.inAt), hm(d.outAt)]).toEqual(["08:30", "17:30"])
    expect(computeDay({ date: TODAY, today: "2026-11-17", timeZone: TZ, events: [], wfh: "FULL" })).toMatchObject({ status: "WFH", credit: 1 })
  })

  it("công tác: 1 công, CT, giờ 08:30–17:30", () => {
    const d = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [], trip: true })
    expect(d).toMatchObject({ status: "TRIP", credit: 1, symbol: "CT", workMinutes: 480 })
    expect([hm(d.inAt), hm(d.outAt)]).toEqual(["08:30", "17:30"])
  })

  it("WFH sáng: không đến văn phòng chiều → 0,5 công (08:30–12:00); chiều chấm ở văn phòng đủ 4 tiếng → 1 công", () => {
    const only = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [], wfh: "AM" })
    expect(only).toMatchObject({ status: "WFH_HALF", credit: 0.5, symbol: "WFH½" })
    expect([hm(only.inAt), hm(only.outAt)]).toEqual(["08:30", "12:00"])
    const both = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [ev("IN", TODAY, "13:00"), ev("OUT", TODAY, "17:30")], wfh: "AM" })
    expect(both).toMatchObject({ status: "WFH_HALF", credit: 1, symbol: "WFH½" })
    expect(computeDay({ date: TODAY, today: TODAY, timeZone: TZ, events: [], wfh: "PM" })).toMatchObject({ status: "NOT_CHECKED_IN" })
  })

  it("chuỗi: WFH, công tác → giữ; WFH nửa ngày + làm đủ buổi kia → giữ, chỉ 0,5 công → đứt", () => {
    const base = { workday: true, suffixes: [] }
    expect(streakEffect({ ...base, credit: 1, date: TODAY, status: "WFH" })).toBe("HOLD")
    expect(streakEffect({ ...base, credit: 1, date: TODAY, status: "TRIP" })).toBe("HOLD")
    expect(streakEffect({ ...base, credit: 1, date: TODAY, status: "WFH_HALF" })).toBe("HOLD")
    expect(streakEffect({ ...base, credit: 0.5, date: TODAY, status: "WFH_HALF" })).toBe("BREAK")
    const s = computeStreak(
      [
        { ...base, credit: 1, date: "2026-11-16", status: "ON_TIME" },
        { ...base, credit: 1, date: "2026-11-17", status: "WFH" },
        { ...base, credit: 1, date: "2026-11-18", status: "ON_TIME" },
      ],
      { streakMilestones: [{ days: 5, points: 20 }], streakCycle: 20, streakStartDays: 1, streakDailyPoints: 0 },
    )
    expect(s.current).toBe(2)
  })

  it("hạng: ngày WFH, WFH nửa ngày không tính vào ngày phải đi làm", () => {
    const d = (date: string, status: "ON_TIME" | "WFH" | "WFH_HALF") => ({ date, workday: true, status, symbol: "X", suffixes: [], onTime: status === "ON_TIME" })
    expect(tierStats([d("2026-11-16", "ON_TIME"), d("2026-11-17", "WFH"), d("2026-11-18", "WFH_HALF")])).toMatchObject({ requiredDays: 1, onTimeDays: 1 })
  })
})

describe("BR-009 sửa 14/11 — dải 🔥 T2–T7", () => {
  it("tuần trước 14/11: Thứ 7 là ngày nghỉ; từ Thứ 7 14/11 (M12-01): Thứ 7 là ngày làm việc", () => {
    const strip = weekStrip({ marks: new Map([["2026-11-21", "on"]]) }, "2026-11-21")
    expect(strip.map((w) => w.length)).toEqual([6, 6])
    expect(strip[0]![5]).toEqual({ date: "2026-11-14", mark: "none" })
    expect(weekStrip({ marks: new Map() }, "2026-11-12")[0]![5]).toEqual({ date: "2026-11-07", mark: "off" })
    expect(strip[1]![5]).toEqual({ date: "2026-11-21", mark: "on" })
  })

  it("PO 17/11 — ngày đứt chuỗi: có chấm → ✓ \"checked\", không chấm → vòng trống \"missed\" (không còn ✕)", () => {
    const marks = new Map([["2026-11-16", "break" as const], ["2026-11-17", "break" as const], ["2026-11-18", "on" as const]])
    const week = weekStrip({ marks }, "2026-11-18", new Set(["2026-11-16", "2026-11-18"]))[1]!
    expect(week.slice(0, 4).map((c) => c.mark)).toEqual(["checked", "missed", "on", "future"])
    expect(week.some((c) => (c.mark as string) === "break")).toBe(false)
  })
})
