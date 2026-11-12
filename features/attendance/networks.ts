import "server-only"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"

/**
 * FR-010 — danh sách dải IP văn phòng (ALLOW) và bị chặn (BLOCK), IPv4 / IPv6 (BR-005).
 * Cột `cidr` là kiểu PostgreSQL cidr → đọc/ghi bằng SQL; so khớp bằng toán tử `<<=` của database.
 */

type Client = Pick<Tx, "$queryRaw"> | typeof db
export type NetworkMatch = "ALLOW" | "BLOCK" | "NONE"
export type OfficeNetworkRow = { id: string; cidr: string; kind: "ALLOW" | "BLOCK"; label: string }

/** BR-005: thuộc một ALLOW và không thuộc BLOCK nào → "ALLOW". Không có IP → "NONE". */
export async function matchNetwork(client: Client, ip: string | null): Promise<NetworkMatch> {
  if (!ip) return "NONE"
  const [r] = await client.$queryRaw<{ allow: boolean | null; block: boolean | null }[]>`
    SELECT bool_or(kind = 'ALLOW') AS allow, bool_or(kind = 'BLOCK') AS block
    FROM office_networks WHERE ${ip}::inet <<= cidr`
  if (r?.block) return "BLOCK"
  return r?.allow ? "ALLOW" : "NONE"
}

export function listOfficeNetworks(client: Client) {
  return client.$queryRaw<OfficeNetworkRow[]>`
    SELECT id, cidr::text AS cidr, kind::text AS kind, label FROM office_networks ORDER BY kind, cidr`
}

/**
 * Chuẩn hoá dải IP bằng database: "203.0.113.9" → "203.0.113.9/32"; từ chối dải có bit host (203.0.113.5/24).
 * Gọi NGOÀI transaction (lỗi ép kiểu trong transaction sẽ hủy cả transaction).
 */
export async function normalizeCidr(client: Client, input: string): Promise<string> {
  const v = input.trim()
  const invalid = new AppError("VALIDATION_ERROR", "Dải IP không hợp lệ — VD 203.0.113.0/24, 203.0.113.9 hoặc 2001:db8:1::/48")
  if (!v || v.length > 64 || !/^[0-9a-fA-F:./]+$/.test(v)) throw invalid
  try {
    const [r] = await client.$queryRaw<{ c: string }[]>`SELECT cidr(${v}::text)::text AS c`
    return r!.c
  } catch {
    throw invalid
  }
}

/** API-018 upsertOfficeNetwork — PER-015 (Admin); `cidr` đã chuẩn hoá bằng `normalizeCidr`. Ghi nhật ký (đổi cấu hình). */
export async function upsertOfficeNetwork(
  tx: Tx,
  actor: { id: string },
  input: { id?: string; cidr: string; kind: "ALLOW" | "BLOCK"; label: string },
) {
  const label = input.label.trim()
  if (!label) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập tên gợi nhớ (VD Wi-Fi tầng 3)")
  const dup = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM office_networks WHERE cidr = ${input.cidr}::cidr`
  if (dup[0] && dup[0].id !== input.id) throw new AppError("CONFLICT", "Dải IP này đã có trong danh sách")

  let before: OfficeNetworkRow | undefined
  let row: OfficeNetworkRow | undefined
  if (input.id) {
    ;[before] = await tx.$queryRaw<OfficeNetworkRow[]>`
      SELECT id, cidr::text AS cidr, kind::text AS kind, label FROM office_networks WHERE id = ${input.id}::uuid FOR UPDATE`
    if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy dải IP")
    ;[row] = await tx.$queryRaw<OfficeNetworkRow[]>`
      UPDATE office_networks SET cidr = ${input.cidr}::cidr, kind = ${input.kind}::network_kind, label = ${label}, updated_at = now()
      WHERE id = ${input.id}::uuid RETURNING id, cidr::text AS cidr, kind::text AS kind, label`
  } else {
    ;[row] = await tx.$queryRaw<OfficeNetworkRow[]>`
      INSERT INTO office_networks (id, cidr, kind, label)
      VALUES (gen_random_uuid(), ${input.cidr}::cidr, ${input.kind}::network_kind, ${label})
      RETURNING id, cidr::text AS cidr, kind::text AS kind, label`
  }
  await writeAudit(tx, {
    actorId: actor.id, action: "office_network.upsert", targetType: "office_network", targetId: row!.id,
    before: before ? { cidr: before.cidr, kind: before.kind, label: before.label } : undefined,
    after: { cidr: row!.cidr, kind: row!.kind, label: row!.label },
  })
  return row!
}

/** API-019 deleteOfficeNetwork — PER-015 (Admin). */
export async function deleteOfficeNetwork(tx: Tx, actor: { id: string }, id: string) {
  const [before] = await tx.$queryRaw<OfficeNetworkRow[]>`
    DELETE FROM office_networks WHERE id = ${id}::uuid RETURNING id, cidr::text AS cidr, kind::text AS kind, label`
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy dải IP")
  await writeAudit(tx, {
    actorId: actor.id, action: "office_network.delete", targetType: "office_network", targetId: id,
    before: { cidr: before.cidr, kind: before.kind, label: before.label },
  })
  return { ok: true as const }
}
