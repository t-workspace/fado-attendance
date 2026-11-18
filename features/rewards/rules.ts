import "server-only"
import { z } from "zod"
import { isYmd } from "@/features/attendance/engine/workday"
import { writeAudit } from "@/lib/audit"
import type { db } from "@/lib/db"
import { AppError } from "@/lib/errors"
import type { Prisma } from "@/lib/generated/prisma/client"
import type { Tx } from "@/lib/transaction"
import { checkBoxBand, checkRules, parseRules, rewardConfigSchema, type RewardConfig } from "./engine/rules"

/**
 * FR-020 — quy tắc điểm có phiên bản (`reward_rule_sets`, ADR-009). Mỗi ngày công dùng phiên bản có
 * `effective_from` ≤ ngày đó gần nhất (AC-071: lưu ngày 20/11 → 20/11 dùng bản cũ, 21/11 dùng bản mới).
 */

type Client = Tx | typeof db
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const toYmd = (d: Date) => d.toISOString().slice(0, 10)

export type RuleSet = { id: string; version: number; effectiveFrom: string; config: RewardConfig }

const toRuleSet = (r: { id: string; version: number; effectiveFrom: Date; config: unknown }): RuleSet => ({
  id: r.id, version: r.version, effectiveFrom: toYmd(r.effectiveFrom), config: parseRules(r.config),
})

/** Phiên bản hiệu lực cho ngày công `date`. */
export async function ruleSetFor(client: Client, date: string): Promise<RuleSet> {
  const r = await client.rewardRuleSet.findFirst({ where: { effectiveFrom: { lte: toDate(date) } }, orderBy: { effectiveFrom: "desc" } })
  if (!r) throw new AppError("RULES_MISSING", "Chưa có quy tắc điểm — Admin cần nạp quy tắc trước")
  return toRuleSet(r)
}

/**
 * Mọi phiên bản (vài dòng) → hàm chọn quy tắc theo ngày. Dùng khi một phép tính trải qua nhiều phiên bản — chuỗi đúng giờ kéo dài
 * qua ngày đổi quy tắc: mỗi ngày trong chuỗi tính theo phiên bản hiệu lực ngày đó (ADR-009, không áp dụng ngược).
 */
export async function ruleTimeline(client: Client): Promise<(date: string) => RewardConfig> {
  const rows = await client.rewardRuleSet.findMany({ orderBy: { effectiveFrom: "asc" } })
  if (!rows.length) throw new AppError("RULES_MISSING", "Chưa có quy tắc điểm — Admin cần nạp quy tắc trước")
  const sets = rows.map(toRuleSet)
  return (date) => (sets.findLast((s) => s.effectiveFrom <= date) ?? sets[0]!).config
}

/** SCR-019 (chỉ đọc): phiên bản đang hiệu lực hôm nay và phiên bản đã hẹn (nếu có). */
export async function currentRuleSets(client: Client, today: string) {
  const [current, upcoming] = await Promise.all([
    client.rewardRuleSet.findFirst({ where: { effectiveFrom: { lte: toDate(today) } }, orderBy: { effectiveFrom: "desc" } }),
    client.rewardRuleSet.findMany({ where: { effectiveFrom: { gt: toDate(today) } }, orderBy: { effectiveFrom: "asc" } }),
  ])
  return { current: current ? toRuleSet(current) : null, upcoming: upcoming.map(toRuleSet) }
}

export const saveRuleSetSchema = z.object({ config: z.unknown(), effectiveFrom: z.string() })

/**
 * API-037 saveRewardRuleSet — PER-024 `reward_rules.manage` (HR, PO 18/11/2026). Kiểm cấu trúc (zod) + giới hạn cứng (BR-016); vượt → RULES_LIMIT_EXCEEDED,
 * cấu hình cũ giữ nguyên (AC-069, AC-070). Hiệu lực từ ngày sau hôm nay trở đi, không áp dụng ngược. Ghi nhật ký (AC-071).
 */
export async function saveRewardRuleSet(tx: Tx, actor: { id: string }, input: { config: unknown; effectiveFrom: string }, today: string) {
  const parsed = rewardConfigSchema.safeParse(input.config)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new AppError("VALIDATION_ERROR", `Cấu hình không đúng cấu trúc: ${issue?.path.join(".") || "config"} — ${issue?.message ?? ""}`.trim())
  }
  const err = checkRules(parsed.data)
  if (err) throw new AppError("RULES_LIMIT_EXCEEDED", err)
  // PO 18/11/2026 — dải điểm hộp quà random: thấp nhất +5…+10, trúng số +50…+100, tỉ lệ ≤ 1%
  const band = checkBoxBand(parsed.data)
  if (band) throw new AppError("RULES_LIMIT_EXCEEDED", band)
  if (!isYmd(input.effectiveFrom)) throw new AppError("VALIDATION_ERROR", "Ngày hiệu lực không hợp lệ")
  if (input.effectiveFrom <= today) throw new AppError("VALIDATION_ERROR", "Quy tắc mới chỉ có hiệu lực từ ngày mai trở đi")

  // Một dòng; effective_from / version UNIQUE — hai Admin lưu cùng lúc thì một người nhận CONFLICT
  const last = await tx.rewardRuleSet.findFirst({ orderBy: { version: "desc" }, select: { version: true } })
  const clash = await tx.rewardRuleSet.findUnique({ where: { effectiveFrom: toDate(input.effectiveFrom) }, select: { id: true } })
  if (clash) throw new AppError("CONFLICT", "Đã có quy tắc hiệu lực từ ngày này — chọn ngày khác")
  const row = await tx.rewardRuleSet.create({
    data: {
      version: (last?.version ?? 0) + 1,
      effectiveFrom: toDate(input.effectiveFrom),
      config: parsed.data as Prisma.InputJsonValue,
      createdById: actor.id,
    },
  })
  await writeAudit(tx, {
    actorId: actor.id, action: "reward_rule_set.create", targetType: "reward_rule_set", targetId: row.id,
    after: { version: row.version, effectiveFrom: input.effectiveFrom },
  })
  return { version: row.version, effectiveFrom: input.effectiveFrom }
}
