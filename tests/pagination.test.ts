/**
 * Quy ước phân trang dùng chung (`lib/pagination.ts`, PO 17/11): đọc `?page`, kẹp trang, cắt mảng, số trang rút gọn, link giữ bộ lọc.
 */
import { describe, expect, it } from "vitest"
import { clampPage, pageHref, pageList, pageParam, pageWindow, paginate } from "@/lib/pagination"

describe("lib/pagination", () => {
  it("pageParam: thiếu / sai / < 1 → 1; nhận mảng", () => {
    expect([pageParam(undefined), pageParam("abc"), pageParam("0"), pageParam("-2"), pageParam("1.5")]).toEqual([1, 1, 1, 1, 1])
    expect([pageParam("3"), pageParam(["4", "9"])]).toEqual([3, 4])
  })

  it("trang vượt quá → trang cuối; danh sách rỗng vẫn có 1 trang", () => {
    expect(clampPage(9, 45, 20)).toBe(3)
    expect(clampPage(5, 0, 20)).toBe(1)
    expect(pageWindow(9, 45, 20)).toEqual({ page: 3, skip: 40, take: 20 })
  })

  it("paginate cắt mảng và trả đủ thông tin trang", () => {
    const all = Array.from({ length: 23 }, (_, i) => i + 1)
    expect(paginate(all, 3, 10)).toEqual({ items: [21, 22, 23], total: 23, page: 3, pageSize: 10, pages: 3 })
    expect(paginate(all, 99, 10).page).toBe(3)
    expect(paginate([], 2, 10)).toEqual({ items: [], total: 0, page: 1, pageSize: 10, pages: 1 })
  })

  it("số trang rút gọn: đầu, cuối, quanh trang hiện tại", () => {
    expect(pageList(1, 4)).toEqual([1, 2, 3, 4])
    expect(pageList(6, 12)).toEqual([1, "gap", 5, 6, 7, "gap", 12])
    expect(pageList(1, 12)).toEqual([1, 2, "gap", 12])
  })

  it("pageHref giữ bộ lọc, bỏ tham số rỗng và page=1", () => {
    expect(pageHref("/me/calendar", { month: "2026-11" }, 2, "#chi-tiet")).toBe("/me/calendar?month=2026-11&page=2#chi-tiet")
    expect(pageHref("/hr/employees", { f: "all", q: "" }, 1)).toBe("/hr/employees?f=all")
    expect(pageHref("/requests", {}, 1)).toBe("/requests")
  })
})
