/**
 * Unit test — M9-01 / M9-07: quy tắc đơn nghỉ phép (BR-025) và đơn làm việc tại nhà (BR-033, PO 14/11/2026);
 * ngày WFH với chuỗi (BR-013) và hạng (BR-015); dải 🔥 T2–T7 (BR-009 sửa 14/11).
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

describe("BR-033 — ngày WFH", () => {
  it("công tính theo giờ chấm như thường; ngày được đánh dấu WFH", () => {
    const d = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [ev("IN", TODAY, "08:30"), ev("OUT", TODAY, "17:30")], wfh: "FULL" })
    expect(d).toMatchObject({ status: "ON_TIME", credit: 1, wfh: true, onTime: true })
    const late = computeDay({ date: TODAY, today: "2026-11-19", timeZone: TZ, events: [ev("IN", TODAY, "09:30"), ev("OUT", TODAY, "18:30")], wfh: "AM" })
    expect(late).toMatchObject({ status: "LATE", credit: 1, wfh: true })
  })

  it("chuỗi: WFH đúng giờ → giữ, không cộng; WFH đi muộn vẫn đứt", () => {
    const base = { workday: true, credit: 1 as const, suffixes: [] }
    expect(streakEffect({ ...base, date: TODAY, status: "ON_TIME", wfh: true })).toBe("HOLD")
    expect(streakEffect({ ...base, date: TODAY, status: "ON_TIME" })).toBe("PLUS")
    expect(streakEffect({ ...base, date: TODAY, status: "LATE", wfh: true })).toBe("BREAK")
    const s = computeStreak(
      [
        { ...base, date: "2026-11-16", status: "ON_TIME" },
        { ...base, date: "2026-11-17", status: "ON_TIME", wfh: true },
        { ...base, date: "2026-11-18", status: "ON_TIME" },
      ],
      { streakMilestones: [{ days: 5, points: 20 }], streakCycle: 20 },
    )
    expect(s.current).toBe(2)
  })

  it("hạng: WFH đúng giờ không tính vào ngày phải đi làm; WFH đi muộn vẫn tính", () => {
    const d = (date: string, status: "ON_TIME" | "LATE", wfh?: boolean) => ({ date, workday: true, status, symbol: status === "LATE" ? "M" : "X", suffixes: [], onTime: status === "ON_TIME", wfh })
    expect(tierStats([d("2026-11-16", "ON_TIME"), d("2026-11-17", "ON_TIME", true), d("2026-11-18", "LATE", true)])).toMatchObject({
      requiredDays: 2, onTimeDays: 1,
    })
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
})
