/** M6-01 — đọc Markdown đơn giản của nội quy (SCR-005): tiêu đề, danh sách, đoạn văn; không bao giờ ra HTML. */
import { describe, expect, it } from "vitest"
import { parsePolicy } from "@/features/policy/components/policy-content"

describe("parsePolicy", () => {
  it("tiêu đề #/##, danh sách -/1., đoạn văn nối dòng, dòng trống tách đoạn", () => {
    expect(parsePolicy("# Nội quy\n\nDòng một\ndòng hai\n\n- a\n- b\n\n## Dữ liệu\n1. x\n2) y")).toEqual([
      { type: "h1", text: "Nội quy" },
      { type: "p", text: "Dòng một dòng hai" },
      { type: "ul", items: ["a", "b"] },
      { type: "h2", text: "Dữ liệu" },
      { type: "ol", items: ["x", "y"] },
    ])
  })

  it("HTML trong nội dung giữ nguyên là chữ (React tự thoát ký tự)", () => {
    expect(parsePolicy("<script>alert(1)</script>")).toEqual([{ type: "p", text: "<script>alert(1)</script>" }])
  })
})
