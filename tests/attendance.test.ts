import { describe, expect, it } from "vitest"
import { formatDuration, V2_WORK_RULES, workMinutes, workMinutesBetween } from "@/features/attendance/engine/work-minutes"
import { clientIpFrom, normalizeIp } from "@/lib/client-ip"

const TZ = "Asia/Ho_Chi_Minh"
const hm = (h: number, m = 0) => h * 60 + m

describe("BR-007 khung tính công", () => {
  it("vào 07:10, ra 16:30 → 07:30–16:30 − 60 = 480 phút", () => {
    expect(workMinutesBetween(hm(7, 10), hm(16, 30), V2_WORK_RULES)).toEqual({ minutes: 480, after20h: false })
  })

  it("vào 08:30, ra 20:30 → 08:30–20:00 − 60 = 630 phút, cờ ra sau 20:00", () => {
    expect(workMinutesBetween(hm(8, 30), hm(20, 30), V2_WORK_RULES)).toEqual({ minutes: 630, after20h: true })
  })

  it("AC-020 vào 08:21, ra 17:40 → làm 8 giờ 19 phút", () => {
    const r = workMinutes(new Date("2026-11-12T01:21:00Z"), new Date("2026-11-12T10:40:00Z"), TZ)
    expect(r.minutes).toBe(499)
    expect(formatDuration(r.minutes)).toBe("8 giờ 19 phút")
  })

  it("chỉ trừ phần trùng giờ nghỉ trưa; ra trước giờ vào → 0", () => {
    expect(workMinutesBetween(hm(8), hm(12, 30)).minutes).toBe(240)
    expect(workMinutesBetween(hm(12, 30), hm(17)).minutes).toBe(240)
    expect(workMinutesBetween(hm(9), hm(8)).minutes).toBe(0)
  })

  it("định dạng thời lượng tiếng Việt", () => {
    expect(formatDuration(45)).toBe("45 phút")
    expect(formatDuration(480)).toBe("8 giờ")
  })
})

describe("BR-005 / ADR-010 IP thật sau proxy", () => {
  it("AC-025 giả header X-Forwarded-For là IP văn phòng từ mạng ngoài → dùng IP do proxy gắn", () => {
    // Trình duyệt tự gửi "203.0.113.10" (IP văn phòng); Traefik nối IP thật bên ngoài vào cuối
    expect(clientIpFrom("203.0.113.10, 100.64.9.9", 1)).toBe("100.64.9.9")
  })

  it("chuẩn hoá IPv4 nhúng IPv6, cổng, IPv6; từ chối chuỗi không phải IP", () => {
    expect(normalizeIp("::ffff:203.0.113.9")).toBe("203.0.113.9")
    expect(normalizeIp("203.0.113.9:443")).toBe("203.0.113.9")
    expect(normalizeIp("[2001:DB8::1]:443")).toBe("2001:db8::1")
    expect(normalizeIp("evil.example")).toBeNull()
    expect(normalizeIp("999.1.1.1")).toBeNull()
  })
})
