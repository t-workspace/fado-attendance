/**
 * Test có database — M9-02 công tác, M9-03 → M9-05 lịch công / bảng công / Excel, M7-01 bù công (kể cả quên máy — chấm hộ M7-02 đã bỏ),
 * M7-03 sự cố, M7-04 báo lỗi. Mỗi test chạy trong transaction rồi rollback; "hôm nay" truyền vào. Không có DATABASE_URL thì bỏ qua.
 */
import { randomUUID } from "node:crypto"
import ExcelJS from "exceljs"
import { describe, expect, it } from "vitest"
import type { Tx } from "@/lib/transaction"

const hasDb = !!process.env.DATABASE_URL
const TZ = "Asia/Ho_Chi_Minh"

describe.skipIf(!hasDb)("M9 / M7 đơn công tác, bù công, sự cố, báo lỗi, bảng công (database)", async () => {
  const { db } = await import("@/lib/db")
  const req = await import("@/features/requests/requests")
  const { computeDays } = await import("@/features/attendance/days")
  const { streakEffect } = await import("@/features/rewards/engine/streak")
  const { daySymbol } = await import("@/features/attendance/engine/compute-day")

  class Rollback extends Error {}
  const inRollback = (fn: (tx: Tx) => Promise<void>) =>
    expect(
      db.$transaction(async (tx) => {
        await fn(tx)
        throw new Rollback()
      }, { timeout: 120_000, maxWait: 10_000 }),
    ).rejects.toBeInstanceOf(Rollback)

  const newUser = (tx: Tx, name: string, managerId?: string) => {
    const t = randomUUID().slice(0, 8)
    return tx.user.create({ data: { ssoSubject: `vitest-${t}`, email: `vitest-${t}@example.test`, fullName: `${name} ${t}`, ...(managerId ? { assignments: { create: { isPrimary: true, manager: { connect: { id: managerId } }, company: { connectOrCreate: { where: { name: "Cty kiểm thử" }, create: { name: "Cty kiểm thử" } } } } } } : {}) } })
  }
  const ev = (tx: Tx, userId: string, kind: "IN" | "OUT", date: string, hm: string) =>
    tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id) VALUES
      (gen_random_uuid(), ${userId}::uuid, ${kind}::attendance_kind, ${new Date(`${date}T${hm}:00+07:00`)}, 'DEVICE_EXCEPTION', ${userId}::uuid)`
  const work = async (tx: Tx, userId: string, date: string, inHm: string, outHm: string) => {
    await ev(tx, userId, "IN", date, inHm)
    await ev(tx, userId, "OUT", date, outHm)
  }
  const one = async (tx: Tx, userId: string, date: string, today: string) =>
    (await computeDays(tx, { userId, from: date, to: date, today, timeZone: TZ }))[0]!

  it("AC-108 / BR-026 công tác 17–18/11 duyệt → 2 ngày CT, 2 công, chuỗi giữ, không điểm; trùng đơn nghỉ → chặn", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      const trip = await req.submitRequest(tx, c, { kind: "TRIP", fromDate: "2026-11-17", toDate: "2026-11-18", destination: "Đà Nẵng", purpose: "Triển khai" }, "2026-11-16")
      expect(trip.status).toBe("PENDING")
      await expect(
        req.submitRequest(tx, c, { kind: "LEAVE", fromDate: "2026-11-18", toDate: "2026-11-18", part: "PM", leaveType: "ANNUAL", reason: "x" }, "2026-11-16"),
      ).rejects.toMatchObject({ code: "REQUEST_OVERLAP" })
      await expect(req.submitRequest(tx, c, { kind: "TRIP", fromDate: "2026-11-17", toDate: "2026-11-17", destination: "", purpose: "x" }, "2026-11-16")).rejects.toMatchObject({
        code: "VALIDATION_ERROR", message: "Vui lòng nhập nơi đến",
      })
      expect((await req.listPendingRequests(tx, hr.id, ["TRIP"])).find((r) => r.id === trip.id)).toMatchObject({ kind: "TRIP", destination: "Đà Nẵng", reason: "Triển khai" })

      await work(tx, c.id, "2026-11-16", "08:30", "17:30")
      await req.reviewRequest(tx, hr, "TRIP", trip.id, "APPROVE", undefined, { today: "2026-11-19", timeZone: TZ })
      const days = await computeDays(tx, { userId: c.id, from: "2026-11-17", to: "2026-11-18", today: "2026-11-19", timeZone: TZ })
      expect(days.map((d) => [d.status, d.credit, d.symbol])).toEqual([["TRIP", 1, "CT"], ["TRIP", 1, "CT"]])
      expect(days.map(streakEffect)).toEqual(["HOLD", "HOLD"])
      expect(await tx.pointTransaction.count({ where: { userId: c.id, source: { in: ["BOX", "OVERTIME"] } } })).toBe(0)
    }))

  it("AC-083 → AC-086 bù công: thiếu chấm ra 16/11 → đơn 17/11 ra 17:35 chờ duyệt, HR thấy; duyệt → 485 phút X·BC, 0 điểm dư công, chuỗi giữ; quá hạn → chặn", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      await ev(tx, c.id, "IN", "2026-11-16", "08:30")
      expect((await one(tx, c.id, "2026-11-16", "2026-11-17")).status).toBe("MISSING_OUT")

      const now = new Date("2026-11-17T09:00:00+07:00")
      const r = await req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-16", outTime: "17:35", reason: "Quên chấm", idempotencyKey: randomUUID() }, "2026-11-17", { now, timeZone: TZ })
      expect(r.status).toBe("PENDING")
      expect((await req.listPendingRequests(tx, hr.id)).some((x) => x.id === r.id && x.kind === "CORRECTION")).toBe(true)
      await expect(
        req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-16", outTime: "17:40", reason: "lần 2" }, "2026-11-17", { now, timeZone: TZ }),
      ).rejects.toMatchObject({ code: "REQUEST_OVERLAP" })
      await expect(
        req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-16", outTime: "17:35", reason: "x" }, "2026-11-20", { now: new Date("2026-11-20T09:00:00+07:00"), timeZone: TZ }),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR", message: "Đã quá 3 ngày làm việc" })
      await expect(
        req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-16", outTime: "21:00", reason: "x" }, "2026-11-17", { now, timeZone: TZ }),
      ).rejects.toMatchObject({ message: "Giờ phải trong 07:30–20:00" })

      await expect(req.reviewRequest(tx, c, "CORRECTION", r.id, "APPROVE")).rejects.toMatchObject({ code: "SELF_ACTION_FORBIDDEN" })
      await req.reviewRequest(tx, hr, "CORRECTION", r.id, "APPROVE", undefined, { today: "2026-11-17", timeZone: TZ })
      const d = await one(tx, c.id, "2026-11-16", "2026-11-17")
      expect(d).toMatchObject({ status: "FULL", credit: 1, workMinutes: 485, suffixes: ["BC"] })
      expect(daySymbol(d)).toBe("X·BC")
      expect(streakEffect(d)).toBe("QUOTA_HOLD")
      const evs = await tx.attendanceEvent.findMany({ where: { userId: c.id, source: "CORRECTION" } })
      expect(evs).toHaveLength(1)
      expect(evs[0]).toMatchObject({ kind: "OUT", correctionRequestId: r.id, createdById: hr.id })
      expect(await tx.pointTransaction.count({ where: { userId: c.id, source: "OVERTIME" } })).toBe(0)
    }))

  it("bù công giờ vào thay lần vào sai (voided_at), không UPDATE giờ cũ", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C", hr.id)
      await work(tx, c.id, "2026-11-16", "11:00", "17:30")
      const r = await req.submitRequest(tx, c, { kind: "CORRECTION", workDate: "2026-11-16", inTime: "08:25", reason: "Máy lỗi lúc sáng" }, "2026-11-16", {
        now: new Date("2026-11-16T18:00:00+07:00"), timeZone: TZ,
      })
      await req.reviewRequest(tx, hr, "CORRECTION", r.id, "APPROVE", undefined, { today: "2026-11-17", timeZone: TZ })
      const ins = await tx.attendanceEvent.findMany({ where: { userId: c.id, kind: "IN" }, orderBy: { occurredAt: "asc" } })
      expect(ins.map((e) => [e.source, !!e.voidedAt])).toEqual([["CORRECTION", false], ["DEVICE_EXCEPTION", true]])
      expect(await one(tx, c.id, "2026-11-16", "2026-11-17")).toMatchObject({ status: "FULL", workMinutes: 485, suffixes: ["BC"] })
    }))

  it("bỏ chấm hộ (16/11): quên điện thoại cả ngày → Vắng; đơn bù công cả giờ vào + ra được duyệt → X·BC, không hộp, không dư công", () =>
    inRollback(async (tx) => {
      const hr = await newUser(tx, "HR")
      const e = await newUser(tx, "E", hr.id)
      expect((await one(tx, e.id, "2026-11-16", "2026-11-17")).status).toBe("ABSENT")

      const r = await req.submitRequest(tx, e, { kind: "CORRECTION", workDate: "2026-11-16", inTime: "08:20", outTime: "17:40", reason: "Quên điện thoại ở nhà" }, "2026-11-17", {
        now: new Date("2026-11-17T09:00:00+07:00"), timeZone: TZ,
      })
      await req.reviewRequest(tx, hr, "CORRECTION", r.id, "APPROVE", undefined, { today: "2026-11-17", timeZone: TZ })
      const d = await one(tx, e.id, "2026-11-16", "2026-11-17")
      expect(d).toMatchObject({ status: "FULL", credit: 1, suffixes: ["BC"], onTime: false })
      expect(streakEffect(d)).toBe("QUOTA_HOLD")
      const evs = await tx.attendanceEvent.findMany({ where: { userId: e.id }, orderBy: { occurredAt: "asc" } })
      expect(evs.map((x) => [x.kind, x.source, x.createdById])).toEqual([["IN", "CORRECTION", hr.id], ["OUT", "CORRECTION", hr.id]])
      expect(await tx.rewardBox.count({ where: { userId: e.id } })).toBe(0)
      expect(await tx.pointTransaction.count({ where: { userId: e.id, source: { in: ["BOX", "OVERTIME"] } } })).toBe(0)
    }))

  it("AC-094 sự cố 16/11 08:00–08:40, bù vào 08:30 / ra 17:30 cho danh sách → ·SC, chuỗi giữ; người vào muộn vì sự cố được thay giờ; AC-095 thiếu giờ bắt đầu → lỗi tại trường", () =>
    inRollback(async (tx) => {
      const { createIncident } = await import("@/features/attendance/incidents")
      const hr = await newUser(tx, "HR")
      const a = await newUser(tx, "A")
      const b = await newUser(tx, "B")
      const ok = await newUser(tx, "OK")
      await work(tx, b.id, "2026-11-16", "08:45", "17:40")
      await work(tx, ok.id, "2026-11-16", "08:10", "17:30")
      const opts = { today: "2026-11-18", timeZone: TZ, now: new Date("2026-11-18T10:00:00+07:00") }
      const base = { date: "2026-11-16", startTime: "08:00", endTime: "08:40", scope: "LIST" as const, userIds: [a.id, b.id, ok.id], inTime: "08:30", outTime: "17:30", description: "Server lỗi" }

      await expect(createIncident(tx, hr, { ...base, startTime: "" }, opts)).rejects.toMatchObject({ field: "startTime", message: "Vui lòng nhập giờ bắt đầu" })
      const r = await createIncident(tx, hr, base, opts)
      expect(r.affected).toBe(2) // OK vào 08:10 trước giờ bù → không đụng tới
      const days = await Promise.all([a, b, ok].map((u) => one(tx, u.id, "2026-11-16", "2026-11-18")))
      expect(days.map((d) => [d.status, d.credit, daySymbol(d)])).toEqual([["FULL", 1, "X·SC"], ["FULL", 1, "X·SC"], ["ON_TIME", 1, "X"]])
      expect(days.slice(0, 2).map(streakEffect)).toEqual(["HOLD", "HOLD"])
      expect(days[1]!.outAt).toEqual(new Date("2026-11-16T17:40:00+07:00")) // giờ ra thật giữ nguyên
      expect(await tx.incidentUser.count({ where: { incidentId: r.incidentId } })).toBe(3)
      expect(await tx.rewardBox.count({ where: { userId: { in: [a.id, b.id] } } })).toBe(0)
    }))

  it("AC-096 báo lỗi: nhân viên gửi → HR thấy kèm mã lỗi, thiết bị; đánh dấu xử lý một lần", () =>
    inRollback(async (tx) => {
      const rep = await import("@/features/attendance/error-reports")
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "C")
      await expect(rep.submitErrorReport(tx, c, { message: "  " })).rejects.toMatchObject({ code: "VALIDATION_ERROR" })
      const r = await rep.submitErrorReport(tx, c, { message: "Bấm chấm vào báo lỗi Wi-Fi", lastErrorCode: "NOT_OFFICE_NETWORK", clientInfo: { platform: "iOS", browser: "Safari" } })
      const open = await rep.listErrorReports(tx, false)
      expect(open.find((x) => x.id === r.id)).toMatchObject({ lastErrorCode: "NOT_OFFICE_NETWORK", clientInfo: { platform: "iOS" }, user: { id: c.id } })
      await rep.markErrorReportHandled(tx, hr, r.id)
      expect((await rep.listErrorReports(tx, true)).find((x) => x.id === r.id)?.handledBy?.fullName).toBe(hr.fullName)
      await expect(rep.markErrorReportHandled(tx, hr, r.id)).rejects.toMatchObject({ code: "INVALID_STATE" })
    }))

  it("AC-109 / AC-110 / AC-112 lịch công + bảng công + Excel: 3 X, 1 M, 1 ½, 1 P → 4,5 công, 1 ngày phép (lễ 24/11 cộng khi đã qua); khớp giữa màn hình và file", () =>
    inRollback(async (tx) => {
      const { myCalendar, timesheet } = await import("@/features/attendance/timesheet")
      const { timesheetWorkbook } = await import("@/features/attendance/timesheet-excel")
      const hr = await newUser(tx, "HR")
      const c = await newUser(tx, "Bảng công C", hr.id)
      await work(tx, c.id, "2026-11-16", "08:30", "17:30")
      await work(tx, c.id, "2026-11-17", "08:30", "17:30")
      await work(tx, c.id, "2026-11-18", "08:30", "17:30")
      await work(tx, c.id, "2026-11-19", "09:15", "18:30")
      await work(tx, c.id, "2026-11-20", "08:30", "14:00")
      const leave = await req.submitRequest(tx, c, { kind: "LEAVE", fromDate: "2026-11-21", toDate: "2026-11-21", part: "FULL", leaveType: "ANNUAL", reason: "Việc nhà" }, "2026-11-16")
      await req.reviewRequest(tx, hr, "LEAVE", leave.id, "APPROVE", undefined, { today: "2026-11-22", timeZone: TZ })

      const cal = await myCalendar(tx, { userId: c.id, month: "2026-11", today: "2026-11-22", timeZone: TZ })
      // BR-036 — kỳ công tháng 11 = 28/10 → 27/11 (31 ngày): 16/11 là ô thứ 20 (chỉ số 19)
      expect(cal.dates[0]).toBe("2026-10-28")
      expect(cal.dates.at(-1)).toBe("2026-11-27")
      expect(cal.days.slice(0, 19).every((d) => d === null)).toBe(true) // trước lần chấm đầu tiên
      // Quy tắc v3 (từ 19/11): 20/11 08:30–14:00 có mặt cả hai buổi → M (về sớm 3 giờ 30), 1 công
      expect(cal.days.slice(19, 26).map((d) => (d ? daySymbol(d) : null))).toEqual(["X", "X", "X", "M", "M", "P", ""])
      expect(cal.days[19]!.inAt).toEqual(new Date("2026-11-16T08:30:00+07:00"))
      // Seed lễ: 24/11 "Ngày Văn hóa Việt Nam" = L, 1 công theo luật (A.13)
      expect(daySymbol(cal.days[27]!)).toBe("L")
      expect(cal.summary).toMatchObject({ credit: 5, leaveDays: 1, lateCount: 1, earlyCount: 1 }) // lễ 24/11 chưa tới → chưa cộng
      expect((await myCalendar(tx, { userId: c.id, month: "2026-11", today: "2026-11-30", timeZone: TZ })).summary.credit).toBe(5 + 1)

      const sheet = await timesheet(tx, { month: "2026-11", q: c.fullName, today: "2026-11-22", timeZone: TZ })
      expect(sheet.rows).toHaveLength(1)
      expect(sheet.rows[0]!.summary).toEqual(cal.summary)

      const file = await timesheetWorkbook(sheet, { exportedAt: new Date("2026-11-22T10:00:00+07:00"), timeZone: TZ, today: "2026-11-22" })
      const wb = new ExcelJS.Workbook()
      await wb.xlsx.load(file as unknown as ArrayBuffer)
      expect(wb.worksheets.map((w) => w.name)).toEqual(["Bảng công", "Chi tiết"])
      const s1 = wb.getWorksheet("Bảng công")!
      const row = s1.getRow(4).values as unknown[]
      expect(row[2]).toBe(c.fullName)
      expect(row[3]).toBe(c.email)
      // Cột: Mã NV, Họ tên, Email, Công ty, Phòng ban, Vị trí, rồi 31 ngày 28/10 → 27/11, rồi 9 cột tổng (công thức)
      const lead = 6
      expect(row[lead + 20]).toBe("X") // cột ngày 16/11
      const s2 = wb.getWorksheet("Chi tiết")!
      expect(s2.rowCount).toBe(2 + 7) // tiêu đề + đầu cột + 6 ngày có ký hiệu + ngày lễ
      // Lễ 24/11 chưa tới: dòng Chi tiết ghi Công 0 + ghi chú, để công thức khớp màn hình
      const holiday = (s2.getRow(9).values as unknown[]).map(String)
      expect(holiday).toContain("L")
      expect(holiday.at(-1)).toContain("chưa cộng vào tổng")

      // Cột tổng là SUMIFS trên sheet Chi tiết theo Email: tự tính lại từ dữ liệu Chi tiết → khớp kết quả lưu sẵn và màn hình
      const keys = ["credit", "leaveDays", "lateCount", "earlyCount", "missingMinutes", "overtimeMinutes", "correctionCount", "offdayShiftDays", "offdayOtMinutes"] as const
      const sumifs = (formula: string) => {
        const m = /^SUMIFS\('Chi tiết'!\$([A-Z]+):\$[A-Z]+,'Chi tiết'!\$([A-Z]+):\$[A-Z]+,\$([A-Z]+)(\d+)\)$/.exec(formula)
        expect(m, formula).not.toBeNull()
        const [, sumCol, keyCol, critCol, critRow] = m!
        const crit = s1.getCell(`${critCol}${critRow}`).value
        let total = 0
        s2.eachRow((r, n) => { if (n > 2 && r.getCell(keyCol!).value === crit) total += Number(r.getCell(sumCol!).value) || 0 })
        return total
      }
      keys.forEach((k, i) => {
        const cell = s1.getRow(4).getCell(lead + 31 + 1 + i).value as { formula: string; result?: number }
        expect(cell.result ?? 0, k).toBe(cal.summary[k]) // exceljs không ghi kết quả 0; Excel tính lại khi mở (fullCalcOnLoad)
        expect(sumifs(cell.formula), k).toBe(cal.summary[k])
      })
      expect((s1.getRow(4).getCell(lead + 32).value as { result: number }).result).toBe(5) // Tổng công
      expect((s1.getRow(4).getCell(lead + 33).value as { result: number }).result).toBe(1) // Ngày phép
    }))
})
