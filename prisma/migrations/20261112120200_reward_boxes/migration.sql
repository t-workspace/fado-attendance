-- M4-03 (FR-014): hộp điểm ngẫu nhiên + điểm treo

-- CreateEnum
CREATE TYPE "box_tier" AS ENUM ('COMMON', 'GOOD', 'RARE', 'JACKPOT');

-- CreateEnum
CREATE TYPE "box_status" AS ENUM ('PENDING', 'CREDITED', 'CANCELLED');

-- CreateTable
CREATE TABLE "reward_boxes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "work_date" DATE NOT NULL,
    "rule_set_id" UUID NOT NULL,
    "tier" "box_tier" NOT NULL,
    "points_drawn" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "status" "box_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reward_boxes_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "point_transactions" ADD COLUMN "reward_box_id" UUID;

-- CreateIndex
CREATE INDEX "reward_boxes_rule_set_id_idx" ON "reward_boxes"("rule_set_id");

-- CreateIndex
CREATE INDEX "reward_boxes_work_date_tier_idx" ON "reward_boxes"("work_date", "tier");

-- CreateIndex
CREATE UNIQUE INDEX "reward_boxes_user_id_work_date_key" ON "reward_boxes"("user_id", "work_date");

-- CreateIndex
CREATE UNIQUE INDEX "point_transactions_reward_box_id_key" ON "point_transactions"("reward_box_id");

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_reward_box_id_fkey" FOREIGN KEY ("reward_box_id") REFERENCES "reward_boxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_boxes" ADD CONSTRAINT "reward_boxes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_boxes" ADD CONSTRAINT "reward_boxes_rule_set_id_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "reward_rule_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

ALTER TABLE "reward_boxes"
  -- BR-010: số quay được > 0; số giữ lại sau trần hộp tháng nằm trong [0, số quay] (AC-044)
  ADD CONSTRAINT "reward_boxes_points_drawn_check" CHECK ("points_drawn" > 0),
  ADD CONSTRAINT "reward_boxes_points_check" CHECK ("points" BETWEEN 0 AND "points_drawn");

-- BR-011: giao dịch hộp điểm luôn trỏ tới hộp, và chỉ giao dịch hộp điểm mới trỏ tới hộp (unique ở trên: cộng một lần)
ALTER TABLE "point_transactions"
  ADD CONSTRAINT "point_transactions_box_check" CHECK (("source" = 'BOX') = ("reward_box_id" IS NOT NULL));
