/**
 * Unit test — M9-02 công tác (BR-026), M9-03 → M9-05 tổng tháng (BR-008, A.13), M7-01 bù công (BR-022), M7-03 sự cố (BR-024).
 */
import { describe, expect, it } from "vitest"
import { computeDay, type DayEvent } from "@/features/attendance/engine/compute-day"
import { monthBounds, shiftMonth, summarizeMonth } from "@/features/attendance/engine/timesheet"
import { isWorkday } from "@/features/attendance/engine/workday"
import { correctionError, rangeError, workdaysAfter } from "@/features/requests/engine/requests"
import { streakEffect } from "@/features/rewards/engine/streak"

const TZ = "Asia/Ho_Chi_Minh"
const wd = (d: string) => isWorkday(d, null)
const ev = (kind: "IN" | "OUT", date: string, hm: string, source: DayEvent["source"] = "PASSKEY"): DayEvent => ({
  kind, occurredAt: new Date(`${date}T${hm}:00+07:00`), source,
})
const day = (date: string, events: DayEvent[], extra: Partial<Parameters<typeof computeDay>[0]> = {}) =>
  computeDay({ date, today: "2026-11-30", timeZone: TZ, events, ...extra })

describe("BR-022 — đơn bù công", () => {
  const base = { workDate: "2026-11-16", outTime: "17:35", nowMinute: 10 * 60, isWorkday: wd }

  it("AC-083 tạo trong hạn; AC-084 quá 3 ngày làm việc (16/11 → 20/11 là ngày thứ 4) → chặn", () => {
    expect(workdaysAfter("2026-11-16", "2026-11-19", wd)).toBe(3)
    expect(correctionError({ ...base, today: "2026-11-17" })).toBeNull()
    expect(correctionError({ ...base, today: "2026-11-19" })).toBeNull()
    expect(correctionError({ ...base, today: "2026-11-20" })).toBe("Đã quá 3 ngày làm việc")
  })

  it("Thứ 7 từ 16/11 là ngày làm việc (tính vào hạn); Chủ nhật không tính", () => {
    expect(workdaysAfter("2026-11-19", "2026-11-23", wd)).toBe(3) // 20 (T6), 21 (T7), 23 (T2)
    expect(correctionError({ ...base, workDate: "2026-11-19", today: "2026-11-23" })).toBeNull()
    expect(correctionError({ ...base, workDate: "2026-11-22", today: "2026-11-23" })).toBe("Ngày cần bù không phải ngày làm việc")
  })

  it("AC-085 giờ ngoài 07:30–20:00 → chặn; thiếu cả hai giờ, vào ≥ ra, giờ chưa tới, ngày chưa tới → chặn", () => {
    const t = { ...base, today: "2026-11-17" }
    expect(correctionError({ ...t, outTime: "21:00" })).toBe("Giờ phải trong 07:30–20:00")
    expect(correctionError({ ...t, inTime: "07:00", outTime: null })).toBe("Giờ phải trong 07:30–20:00")
    expect(correctionError({ ...t, outTime: null })).toBe("Nhập ít nhất giờ vào hoặc giờ ra")
    expect(correctionError({ ...t, inTime: "18:00" })).toBe("Giờ vào phải trước giờ ra")
    expect(correctionError({ ...t, workDate: "2026-11-17", outTime: "17:35" })).toBe("Giờ đề nghị chưa tới")
    expect(correctionError({ ...t, workDate: "2026-11-18" })).toBe("Không bù công cho ngày chưa tới")
    expect(correctionError({ ...t, outTime: "25:00" })).toBe("Giờ không hợp lệ")
  })

  it("AC-086 vào 08:30 thật + ra 17:35 bù công → 485 phút, X·BC, 1 công, chuỗi giữ có hạn mức", () => {
    const d = day("2026-11-16", [ev("IN", "2026-11-16", "08:30"), ev("OUT", "2026-11-16", "17:35", "CORRECTION")])
    expect(d).toMatchObject({ status: "FULL", credit: 1, symbol: "X", suffixes: ["BC"], workMinutes: 485, onTime: false })
    expect(streakEffect(d)).toBe("QUOTA_HOLD")
  })
})

describe("BR-026 / BR-024 / BR-023 — công tác, sự cố, chấm hộ", () => {
  it("đơn công tác luôn cả ngày, tạo lùi tối đa 30 ngày", () => {
    expect(rangeError({ kind: "TRIP", from: "2026-11-17", to: "2026-11-18", part: "FULL", today: "2026-11-16" })).toBeNull()
    expect(rangeError({ kind: "TRIP", from: "2026-11-17", to: "2026-11-17", part: "AM", today: "2026-11-16" })).toMatch(/cả ngày/)
    expect(rangeError({ kind: "TRIP", from: "2026-10-01", to: "2026-10-02", part: "FULL", today: "2026-11-16" })).toMatch(/lùi tối đa/)
  })

  it("AC-108 ngày công tác: CT, 1 công, chuỗi giữ", () => {
    const d = day("2026-11-17", [], { trip: true })
    expect(d).toMatchObject({ status: "TRIP", credit: 1, symbol: "CT" })
    expect(streakEffect(d)).toBe("HOLD")
  })

  it("AC-094 ngày sự cố: vào 08:30 bù + ra thật → X·SC, chuỗi giữ không tính hạn mức", () => {
    const d = day("2026-11-16", [ev("IN", "2026-11-16", "08:30", "INCIDENT"), ev("OUT", "2026-11-16", "17:30")])
    expect(d).toMatchObject({ status: "FULL", credit: 1, suffixes: ["SC"] })
    expect(streakEffect(d)).toBe("HOLD")
  })

  it("AC-090 chấm hộ người không có máy phù hợp → Đúng giờ; AC-091 người quên máy → đủ công ·CH, giữ có hạn mức", () => {
    const events = [ev("IN", "2026-11-16", "08:20", "PROXY"), ev("OUT", "2026-11-16", "17:30", "PROXY")]
    expect(day("2026-11-16", events, { noSuitableDevice: true })).toMatchObject({ status: "ON_TIME", onTime: true, suffixes: ["CH"] })
    const e = day("2026-11-16", events)
    expect(e).toMatchObject({ status: "FULL", credit: 1, suffixes: ["CH"] })
    expect(streakEffect(e)).toBe("QUOTA_HOLD")
  })
})

describe("A.13 — tổng tháng (FR-035 → FR-037)", () => {
  it("AC-112 3 X, 1 M, 1 ½, 1 P → Tổng công 4,5, ngày phép 1; ngày trước khi dùng app bỏ qua", () => {
    const days = [
      null,
      day("2026-11-16", [ev("IN", "2026-11-16", "08:30"), ev("OUT", "2026-11-16", "17:30")]),
      day("2026-11-17", [ev("IN", "2026-11-17", "08:30"), ev("OUT", "2026-11-17", "17:40")]),
      day("2026-11-18", [ev("IN", "2026-11-18", "08:30"), ev("OUT", "2026-11-18", "17:30", "CORRECTION")]),
      day("2026-11-19", [ev("IN", "2026-11-19", "09:15"), ev("OUT", "2026-11-19", "18:30")]),
      day("2026-11-20", [ev("IN", "2026-11-20", "08:30"), ev("OUT", "2026-11-20", "14:00")]),
      day("2026-11-21", [], { leave: "FULL" }),
      day("2026-11-22", []),
    ]
    expect(days.map((d) => d?.symbol ?? null)).toEqual([null, "X", "X", "X", "M", "½", "P", ""])
    expect(summarizeMonth(days)).toMatchObject({
      credit: 4.5, leaveDays: 1, lateCount: 1, overtimeMinutes: 10 + 15, missingMinutes: 480 - 270, correctionCount: 1, proxyCount: 0,
    })
  })

  it("tháng: kiểm định dạng, lùi / tiến qua năm", () => {
    expect(monthBounds("2026-11")).toEqual({ from: "2026-11-01", to: "2026-11-30" })
    expect(monthBounds("2026-13")).toBeNull()
    expect(shiftMonth("2026-01", -1)).toBe("2025-12")
    expect(shiftMonth("2026-12", 1)).toBe("2027-01")
  })
})
