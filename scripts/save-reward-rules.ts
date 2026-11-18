/**
 * FR-020 / API-037 — nạp phiên bản quy tắc điểm mới (trong hạn chưa có màn hình sửa — FR-043 sau hạn).
 * Kiểm cấu trúc + giới hạn cứng (BR-016) rồi mới lưu; hiệu lực từ ngày sau hôm nay; ghi nhật ký dưới tên Admin.
 *
 *   pnpm rules:save <file.json> <YYYY-MM-DD hiệu lực> <email Admin>
 *
 * File JSON có cùng cấu trúc `DEFAULT_RULES` (features/rewards/engine/rules.ts). In quy tắc hiện tại: `pnpm rules:save --print`.
 */
import { readFileSync } from "node:fs"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"
import { withTransaction } from "@/lib/transaction"
import { ruleSetFor, saveRewardRuleSet } from "@/features/rewards/rules"

async function main() {
  const [file, effectiveFrom, adminEmail] = process.argv.slice(2)
  const today = localDate(new Date(), env.APP_TIMEZONE)
  if (file === "--print") {
    const r = await ruleSetFor(db, today)
    console.log(`// Phiên bản ${r.version}, hiệu lực từ ${r.effectiveFrom}`)
    console.log(JSON.stringify(r.config, null, 2))
    return
  }
  if (!file || !effectiveFrom || !adminEmail) throw new Error("Cách dùng: pnpm rules:save <file.json> <YYYY-MM-DD> <email Admin>")
  // PO 18/11/2026: HR cấu hình điểm (quyền reward_rules.manage — ADR-019)
  const admin = await db.user.findFirst({
    where: { email: adminEmail.toLowerCase(), roles: { some: { role: { permissions: { some: { permissionCode: "reward_rules.manage" } } } } } },
    select: { id: true },
  })
  if (!admin) throw new Error(`Không tìm thấy người có quyền cấu hình điểm với email ${adminEmail}`)
  const config: unknown = JSON.parse(readFileSync(file, "utf8"))
  const r = await withTransaction((tx) => saveRewardRuleSet(tx, admin, { config, effectiveFrom }, today))
  console.log(`Đã lưu quy tắc phiên bản ${r.version}, hiệu lực từ ${r.effectiveFrom}`)
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
