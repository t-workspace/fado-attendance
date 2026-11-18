import "server-only"
import { ruleSetFor } from "@/features/rewards/rules"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError, FieldError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"
import { pointsFor, redeemable } from "./engine"

/**
 * FR-039 — danh mục Solace (API-047, API-048, API-051). Giá điểm tính khi đọc từ hệ số đ/điểm của quy tắc hiệu lực
 * (BR-029); món phụ thu / Tạm hết / đã ẩn không có nút đổi (AC-114).
 */

type Client = Tx | typeof db

export type CatalogItem = {
  id: string
  name: string
  priceVnd: number
  points: number
  isAddon: boolean
  availability: "AVAILABLE" | "OUT_OF_STOCK"
  active: boolean
  redeemable: boolean
}

/** Hệ số đ/điểm hôm nay (quy tắc điểm hiệu lực — mặc định 100). */
export async function vndPerPoint(client: Client, today: string): Promise<number> {
  return (await ruleSetFor(client, today)).config.pointValueVnd
}

/** API-051 listSolaceItems — `all` = cả món đã ẩn (SCR-021). Sắp theo giá rồi tên. */
export async function listItems(client: Client, today: string, opts: { all?: boolean } = {}): Promise<CatalogItem[]> {
  const [rate, rows] = await Promise.all([
    vndPerPoint(client, today),
    client.solaceItem.findMany({ where: opts.all ? {} : { active: true }, orderBy: [{ priceVnd: "asc" }, { name: "asc" }] }),
  ])
  return rows.map((r) => ({
    id: r.id, name: r.name, priceVnd: r.priceVnd, points: pointsFor(r.priceVnd, rate), isAddon: r.isAddon,
    availability: r.availability, active: r.active, redeemable: redeemable(r),
  }))
}

export type ItemInput = { id?: string; name: string; priceVnd: number; isAddon: boolean; active: boolean }

/** API-047 upsertSolaceItem — Nhân viên Solace (PER-017). Lỗi theo trường; tên trùng → field name. */
export async function upsertItem(tx: Tx, actor: { id: string }, input: ItemInput) {
  const name = input.name.trim().replace(/\s+/g, " ")
  if (!name) throw new FieldError("name", "Vui lòng nhập tên món")
  if (name.length > 100) throw new FieldError("name", "Tên món tối đa 100 ký tự")
  if (!Number.isInteger(input.priceVnd) || input.priceVnd <= 0) throw new FieldError("priceVnd", "Giá bán phải là số nguyên dương")
  if (input.priceVnd > 10_000_000) throw new FieldError("priceVnd", "Giá bán quá lớn")
  const dup = await tx.solaceItem.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(input.id ? { NOT: { id: input.id } } : {}) } })
  if (dup) throw new FieldError("name", "Đã có món cùng tên")

  const data = { name, priceVnd: input.priceVnd, isAddon: input.isAddon, active: input.active }
  if (input.id) {
    const before = await tx.solaceItem.findUnique({ where: { id: input.id } })
    if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy món")
    const row = await tx.solaceItem.update({ where: { id: input.id }, data })
    await writeAudit(tx, {
      actorId: actor.id, action: "solace_item.update", targetType: "solace_item", targetId: row.id,
      before: { name: before.name, priceVnd: before.priceVnd, isAddon: before.isAddon, active: before.active }, after: data,
    })
    return row
  }
  const row = await tx.solaceItem.create({ data })
  await writeAudit(tx, { actorId: actor.id, action: "solace_item.create", targetType: "solace_item", targetId: row.id, after: data })
  return row
}

/** API-048 setItemAvailability — Nhân viên Solace (PER-017). */
export async function setAvailability(tx: Tx, actor: { id: string }, input: { id: string; availability: "AVAILABLE" | "OUT_OF_STOCK" }) {
  const before = await tx.solaceItem.findUnique({ where: { id: input.id } })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy món")
  if (before.availability === input.availability) return before
  const row = await tx.solaceItem.update({ where: { id: input.id }, data: { availability: input.availability } })
  await writeAudit(tx, {
    actorId: actor.id, action: "solace_item.availability", targetType: "solace_item", targetId: row.id,
    before: { availability: before.availability }, after: { availability: row.availability },
  })
  return row
}
