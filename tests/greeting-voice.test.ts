/**
 * Unit test M12-08 — câu chúc → câu đọc thành tiếng (hàm thuần `toSpeech`).
 */
import { describe, expect, it } from "vitest"
import { renderGreeting } from "@/features/rewards/engine/greeting"
import { toSpeech } from "@/features/rewards/greeting-voice"

describe("M12-08 toSpeech", () => {
  it("bỏ emoji, đọc chuỗi và điểm thành chữ", () => {
    const text = renderGreeting("MORNING", "Chào {ten}! Chúc bạn một ngày làm việc thật vui ☀️", { name: "Thuận", streak: 8, points: 6 })
    expect(text).toContain("🔥")
    expect(toSpeech(text)).toBe("Chào Thuận! Chúc bạn một ngày làm việc thật vui, chuỗi 8 ngày, cộng 6 điểm")
    expect(toSpeech("🔥 5 ngày")).toBe("chuỗi 5 ngày")
    expect(toSpeech("Tuyệt! 🔥 5 ngày")).toBe("Tuyệt! chuỗi 5 ngày")
  })

  it("lời tạm biệt giữ giờ làm, bỏ 👋", () => {
    const text = renderGreeting("GOODBYE", null, { name: "Thuận", workDuration: "8 giờ 24 phút" })
    expect(toSpeech(text)).toBe("Hẹn mai gặp lại, Thuận! Hôm nay bạn làm 8 giờ 24 phút")
  })

  it("ký hiệu ½ đọc là nửa, emoji ghép (ZWJ, tông da) bị bỏ hết", () => {
    expect(toSpeech("Tối đa ½ công 👩🏻‍💻 🎉")).toBe("Tối đa nửa công")
  })

  it("câu chỉ có emoji → rỗng (không đọc)", () => {
    expect(toSpeech("🎉 ✨")).toBe("")
  })
})
