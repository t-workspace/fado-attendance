-- M4-01 (FR-020, FR-019): quy tắc điểm có phiên bản (ADR-009) + sổ cái điểm chỉ thêm (ADR-008, ADR-014)

-- CreateEnum
CREATE TYPE "point_source" AS ENUM ('BOX', 'OVERTIME', 'STREAK', 'TIER', 'ADJUSTMENT', 'REDEMPTION');

-- CreateTable
CREATE TABLE "reward_rule_sets" (
    "id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "effective_from" DATE NOT NULL,
    "config" JSONB NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reward_rule_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "point_transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "source" "point_source" NOT NULL,
    "work_date" DATE,
    "streak_level" INTEGER,
    "period_month" DATE,
    "reason" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reward_rule_sets_version_key" ON "reward_rule_sets"("version");

-- CreateIndex
CREATE UNIQUE INDEX "reward_rule_sets_effective_from_key" ON "reward_rule_sets"("effective_from");

-- CreateIndex
CREATE INDEX "point_transactions_user_id_created_at_idx" ON "point_transactions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "point_transactions_user_id_source_work_date_idx" ON "point_transactions"("user_id", "source", "work_date");

-- AddForeignKey
ALTER TABLE "reward_rule_sets" ADD CONSTRAINT "reward_rule_sets_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

ALTER TABLE "reward_rule_sets"
  ADD CONSTRAINT "reward_rule_sets_version_check" CHECK ("version" > 0),
  ADD CONSTRAINT "reward_rule_sets_config_check" CHECK (jsonb_typeof("config") = 'object');

-- ADR-009: không sửa phiên bản cũ — đổi quy tắc là thêm phiên bản mới
CREATE TRIGGER "reward_rule_sets_append_only" BEFORE UPDATE OR DELETE ON "reward_rule_sets"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();

ALTER TABLE "point_transactions"
  -- BR-017
  ADD CONSTRAINT "point_transactions_amount_check" CHECK ("amount" <> 0),
  ADD CONSTRAINT "point_transactions_adjustment_reason_check" CHECK ("source" <> 'ADJUSTMENT' OR length(btrim(coalesce("reason", ''))) > 0),
  ADD CONSTRAINT "point_transactions_sign_check" CHECK (("source" = 'REDEMPTION') = ("amount" < 0) OR "source" = 'ADJUSTMENT'),
  -- BR-014: mốc chuỗi luôn có mức; FR-018: điểm hạng luôn có tháng (ngày 1)
  ADD CONSTRAINT "point_transactions_streak_level_check" CHECK ((("source" = 'STREAK') = ("streak_level" IS NOT NULL)) AND coalesce("streak_level", 1) > 0),
  ADD CONSTRAINT "point_transactions_period_month_check" CHECK ((("source" = 'TIER') = ("period_month" IS NOT NULL)) AND coalesce(EXTRACT(DAY FROM "period_month"), 1) = 1),
  -- Điểm theo ngày công luôn có ngày (cũng là tháng tính trần — BR-016)
  ADD CONSTRAINT "point_transactions_work_date_check" CHECK ("source" NOT IN ('BOX', 'OVERTIME', 'STREAK') OR "work_date" IS NOT NULL);

-- Không ghi trùng: một mốc mỗi mức mỗi ngày (BR-014), một lần điểm hạng mỗi tháng (BR-015)
CREATE UNIQUE INDEX "point_transactions_streak_unique" ON "point_transactions" ("user_id", "work_date", "streak_level") WHERE "source" = 'STREAK';
CREATE UNIQUE INDEX "point_transactions_tier_unique" ON "point_transactions" ("user_id", "period_month") WHERE "source" = 'TIER';

-- ADR-014: sổ cái chỉ thêm — chặn sửa / xoá kể cả từ script
CREATE TRIGGER "point_transactions_append_only" BEFORE UPDATE OR DELETE ON "point_transactions"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();

-- FR-020 — seed quy tắc v1 theo PROPOSAL Phụ lục A.4–A.7, A.12 (giống DEFAULT_RULES trong features/rewards/engine/rules.ts).
-- Hiệu lực từ 01/11/2026 (trước ngày dùng thử). Chạy lại không ghi đè.
INSERT INTO "reward_rule_sets" ("id", "version", "effective_from", "config") VALUES (gen_random_uuid(), 1, '2026-11-01', '{
  "boxTiers": [
    {"tier": "COMMON", "min": 2, "max": 4, "weight": 7000},
    {"tier": "GOOD", "min": 5, "max": 8, "weight": 2500},
    {"tier": "RARE", "min": 10, "max": 15, "weight": 450},
    {"tier": "JACKPOT", "min": 50, "max": 50, "weight": 50}
  ],
  "monthlyBoxCap": 150,
  "jackpot": {"perUser": 1, "perCompany": 5},
  "overtimeBrackets": [
    {"minMinutes": 11, "points": 2},
    {"minMinutes": 31, "points": 5},
    {"minMinutes": 61, "points": 8},
    {"minMinutes": 91, "points": 12}
  ],
  "overtimeDailyCap": 12,
  "overtimeMonthlyCap": 150,
  "streakMilestones": [
    {"days": 5, "points": 50},
    {"days": 10, "points": 100},
    {"days": 15, "points": 200},
    {"days": 20, "points": 300}
  ],
  "streakCycle": 20,
  "tiers": {
    "DIAMOND": {"minRate": 1, "maxCorrections": 0, "points": 200},
    "GOLD": {"minRate": 0.95, "maxCorrections": 1, "points": 120},
    "SILVER": {"minRate": 0.85, "maxCorrections": null, "points": 50}
  },
  "tierMinDays": 10,
  "firstMonthMinDays": 8,
  "pointValueVnd": 100,
  "totalMonthlyCap": 1500
}'::jsonb) ON CONFLICT DO NOTHING;
