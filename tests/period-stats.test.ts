/**
 * SCR-002 — thống kê kỳ công (PO 17/11), hàm thuần `engine/period-stats.ts`: giờ làm, công, thiếu công.
 */
import { describe, expect, it } from "vitest"
import type { DayStatus } from "@/features/attendance/engine/compute-day"
import { periodStats } from "@/features/attendance/engine/period-stats"

const day = (date: string, status: DayStatus, credit: 0 | 0.5 | 1, workMinutes: number | null, workday = true) => ({
  date, status, credit, workMinutes, workday,
})

describe("thống kê kỳ công trên SCR-002", () => {
  it("cộng giờ làm và công; thiếu công = 1 − công − phần nghỉ phép trên ngày làm việc đã xong", () => {
    const s = periodStats(
      [
        day("2026-11-02", "ON_TIME", 1, 540),
        day("2026-11-03", "HALF", 0.5, 300), // thiếu 0,5
        day("2026-11-04", "ABSENT", 0, null), // thiếu 1
        day("2026-11-05", "LEAVE", 0, null), // nghỉ phép cả ngày — không thiếu
        day("2026-11-06", "LEAVE_HALF", 0.5, 250), // nửa phép + nửa công — không thiếu
        day("2026-11-08", "DAY_OFF", 0, null, false), // Chủ nhật
      ],
      "2026-11-10",
    )
    expect(s).toEqual({ workMinutes: 1090, credit: 2, missingCredit: 1.5 })
  })

  it("hôm nay đang làm / chưa chấm và ngày sau hôm nay không bị tính thiếu", () => {
    const s = periodStats(
      [day("2026-11-17", "IN_PROGRESS", 0, null), day("2026-11-17", "NOT_CHECKED_IN", 0, null), day("2026-11-18", "UPCOMING", 0, null)],
      "2026-11-17",
    )
    expect(s).toEqual({ workMinutes: 0, credit: 0, missingCredit: 0 })
  })
})
