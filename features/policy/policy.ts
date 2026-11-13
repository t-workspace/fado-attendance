import "server-only"
import { isYmd } from "@/features/attendance/engine/workday"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Tx } from "@/lib/transaction"

/**
 * FR-024 — nội quy chấm công + điều khoản dữ liệu (BR-021). Phiên bản hiệu lực = phiên bản mới nhất có
 * `effective_from ≤ hôm nay`; chưa có phiên bản nào → không chặn (app chạy bình thường tới khi HR ban hành — O-06).
 * Người chưa đồng ý phiên bản hiệu lực: không chấm, không đăng ký thiết bị (`assertPolicyAccepted` ở server action).
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

export const MAX_POLICY_CHARS = 20_000
export const MSG_POLICY_NOT_ACCEPTED = "Bạn cần đọc và đồng ý nội quy chấm công trước khi chấm công"

export type PolicyView = { id: string; version: number; contentMd: string; effectiveFrom: string }

const view = (r: { id: string; version: number; contentMd: string; effectiveFrom: Date }): PolicyView => ({
  id: r.id, version: r.version, contentMd: r.contentMd, effectiveFrom: toYmd(r.effectiveFrom),
})

/** Phiên bản đang hiệu lực hôm nay (null = chưa ban hành). */
export async function currentPolicy(client: Client, today: string): Promise<PolicyView | null> {
  const r = await client.policyVersion.findFirst({ where: { effectiveFrom: { lte: toDate(today) } }, orderBy: { version: "desc" } })
  return r ? view(r) : null
}

/** SCR-002 / SCR-005: nội quy hiệu lực + người này đã đồng ý chưa. `required` = phải đồng ý mới được chấm. */
export async function policyStatus(client: Client, userId: string, today: string) {
  const policy = await currentPolicy(client, today)
  if (!policy) return { policy: null, acceptedAt: null as Date | null, required: false }
  const a = await client.policyAcceptance.findUnique({
    where: { userId_policyVersionId: { userId, policyVersionId: policy.id } },
    select: { acceptedAt: true },
  })
  return { policy, acceptedAt: a?.acceptedAt ?? null, required: !a }
}

/** BR-021 — chặn ở server: chấm (API-015, API-016) và đăng ký thiết bị (API-006, API-007). */
export async function assertPolicyAccepted(client: Client, userId: string, today: string) {
  if ((await policyStatus(client, userId, today)).required) throw new AppError("POLICY_NOT_ACCEPTED", MSG_POLICY_NOT_ACCEPTED)
}

/** API-014 acceptPolicy — đồng ý đúng phiên bản đang hiệu lực (bấm lại không ghi thêm), ghi nhật ký. */
export async function acceptPolicy(tx: Tx, actor: { id: string }, input: { policyVersionId: string }, today: string) {
  const policy = await currentPolicy(tx, today)
  if (!policy || policy.id !== input.policyVersionId) {
    throw new AppError("INVALID_STATE", "Nội quy đã có phiên bản mới — vui lòng tải lại trang và đọc lại")
  }
  const rows = await tx.$queryRaw<{ accepted_at: Date }[]>`
    INSERT INTO policy_acceptances (id, user_id, policy_version_id)
    VALUES (gen_random_uuid(), ${actor.id}::uuid, ${policy.id}::uuid)
    ON CONFLICT (user_id, policy_version_id) DO NOTHING
    RETURNING accepted_at`
  if (rows[0]) {
    await writeAudit(tx, {
      actorId: actor.id, action: "policy.accept", targetType: "policy_version", targetId: policy.id,
      after: { version: policy.version, effectiveFrom: policy.effectiveFrom },
    })
    return { acceptedAt: rows[0].accepted_at }
  }
  const a = await tx.policyAcceptance.findUniqueOrThrow({
    where: { userId_policyVersionId: { userId: actor.id, policyVersionId: policy.id } },
    select: { acceptedAt: true },
  })
  return { acceptedAt: a.acceptedAt }
}

/**
 * SCR-019 — Admin ban hành phiên bản nội quy mới (PER-015). Hiệu lực từ hôm nay hoặc ngày sau; mọi người phải đồng ý lại
 * khi phiên bản mới có hiệu lực (BR-021 "áp dụng cả người đã đăng ký"). Phiên bản cũ không sửa được (trigger).
 */
export async function publishPolicy(tx: Tx, actor: { id: string }, input: { contentMd: string; effectiveFrom: string }, today: string) {
  const contentMd = input.contentMd.replace(/\r\n/g, "\n").trim()
  if (!contentMd) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập nội dung nội quy")
  if (contentMd.length > MAX_POLICY_CHARS) throw new AppError("VALIDATION_ERROR", `Nội quy tối đa ${MAX_POLICY_CHARS.toLocaleString("vi-VN")} ký tự`)
  if (!isYmd(input.effectiveFrom)) throw new AppError("VALIDATION_ERROR", "Ngày hiệu lực không hợp lệ")
  if (input.effectiveFrom < today) throw new AppError("VALIDATION_ERROR", "Ngày hiệu lực phải từ hôm nay trở đi")

  // Khoá theo bảng để hai Admin lưu cùng lúc không trùng số phiên bản
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('policy_versions'))`
  const last = await tx.policyVersion.aggregate({ _max: { version: true } })
  const row = await tx.policyVersion.create({
    data: { version: (last._max.version ?? 0) + 1, contentMd, effectiveFrom: toDate(input.effectiveFrom), createdById: actor.id },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "policy_version.create", targetType: "policy_version", targetId: row.id,
    after: { version: row.version, effectiveFrom: input.effectiveFrom, chars: contentMd.length },
  })
  return view(row)
}

/** SCR-019 — phiên bản hiệu lực, phiên bản hẹn ngày, số người đã đồng ý phiên bản hiệu lực. */
export async function policyAdminView(client: Client, today: string) {
  const [current, upcoming, staff] = await Promise.all([
    currentPolicy(client, today),
    client.policyVersion.findMany({ where: { effectiveFrom: { gt: toDate(today) } }, orderBy: { version: "asc" } }),
    client.user.count({ where: { attendanceExempt: false } }),
  ])
  const accepted = current ? await client.policyAcceptance.count({ where: { policyVersionId: current.id } }) : 0
  return { current, upcoming: upcoming.map(view), accepted, staff }
}
