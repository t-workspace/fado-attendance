import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"
import { pickBySeed, renderGreeting, type GreetingData, type GreetingKindValue } from "./engine/greeting"

/** FR-013 — kho lời chúc (`greetings`), Admin quản lý ở SCR-019 (API-038, API-039, PER-015). */

type Client = Tx | typeof db
export type GreetingRow = { id: string; kind: GreetingKindValue; text: string; active: boolean }

const MAX_TEXT = 200

export async function listGreetings(client: Client): Promise<GreetingRow[]> {
  return client.greeting.findMany({ orderBy: [{ kind: "asc" }, { createdAt: "asc" }], select: { id: true, kind: true, text: true, active: true } })
}

/** Lời chúc cho một lần chấm: câu đang bật theo loại, chọn xoay vòng theo `seed`; kho trống → câu mặc định (AC-041). */
export async function greetingFor(client: Client, kind: GreetingKindValue, seed: string, data: GreetingData): Promise<string> {
  const rows = await client.greeting.findMany({ where: { kind, active: true }, orderBy: { createdAt: "asc" }, select: { text: true } })
  return renderGreeting(kind, pickBySeed(rows, seed)?.text ?? null, data)
}

const snap = (r: GreetingRow) => ({ kind: r.kind, text: r.text, active: r.active })

/** API-038 upsertGreeting — thêm / sửa câu chúc, ghi nhật ký. */
export async function upsertGreeting(tx: Tx, actor: { id: string }, input: { id?: string; kind: GreetingKindValue; text: string; active: boolean }) {
  const text = input.text.trim().replace(/\s+/g, " ")
  if (!text) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập câu chúc")
  if (text.length > MAX_TEXT) throw new AppError("VALIDATION_ERROR", `Câu chúc tối đa ${MAX_TEXT} ký tự`)
  const unknown = text.match(/\{[^}]*\}/g)?.filter((v) => !["{ten}", "{chuoi}", "{diem}", "{gio_lam}"].includes(v))
  if (unknown?.length) throw new AppError("VALIDATION_ERROR", `Biến không hợp lệ: ${unknown.join(", ")} — chỉ dùng {ten}, {chuoi}, {diem}, {gio_lam}`)

  const select = { id: true, kind: true, text: true, active: true } as const
  if (input.id) {
    const before = await tx.greeting.findUnique({ where: { id: input.id }, select })
    if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy câu chúc")
    const row = await tx.greeting.update({ where: { id: input.id }, data: { kind: input.kind, text, active: input.active }, select })
    await writeAudit(tx, { actorId: actor.id, action: "greeting.upsert", targetType: "greeting", targetId: row.id, before: snap(before), after: snap(row) })
    return row
  }
  const row = await tx.greeting.create({ data: { kind: input.kind, text, active: input.active }, select })
  await writeAudit(tx, { actorId: actor.id, action: "greeting.upsert", targetType: "greeting", targetId: row.id, after: snap(row) })
  return row
}

/** API-039 deleteGreeting — xoá câu chúc khỏi kho (nhật ký giữ nội dung cũ). */
export async function deleteGreeting(tx: Tx, actor: { id: string }, id: string) {
  const before = await tx.greeting.findUnique({ where: { id }, select: { id: true, kind: true, text: true, active: true } })
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy câu chúc")
  await tx.greeting.delete({ where: { id } })
  await writeAudit(tx, { actorId: actor.id, action: "greeting.delete", targetType: "greeting", targetId: id, before: snap(before) })
  return { ok: true as const }
}
