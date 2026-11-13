-- M5-02 (FR-018): chốt tháng + hạng chuyên cần (BR-015, A-51)

-- CreateEnum
CREATE TYPE "monthly_tier" AS ENUM ('DIAMOND', 'GOLD', 'SILVER', 'NONE');

-- CreateTable
CREATE TABLE "month_closings" (
    "month" DATE NOT NULL,
    "closed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "month_closings_pkey" PRIMARY KEY ("month")
);

-- CreateTable
CREATE TABLE "monthly_tiers" (
    "user_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "tier" "monthly_tier" NOT NULL,
    "on_time_days" INTEGER NOT NULL,
    "required_days" INTEGER NOT NULL,

    CONSTRAINT "monthly_tiers_pkey" PRIMARY KEY ("user_id","month")
);

-- CreateIndex
CREATE INDEX "monthly_tiers_month_idx" ON "monthly_tiers"("month");

-- AddForeignKey
ALTER TABLE "monthly_tiers" ADD CONSTRAINT "monthly_tiers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_tiers" ADD CONSTRAINT "monthly_tiers_month_fkey" FOREIGN KEY ("month") REFERENCES "month_closings"("month") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Tháng = ngày 1 (một dòng mỗi tháng, PK chống chốt trùng — UC-006 E1)
ALTER TABLE "month_closings" ADD CONSTRAINT "month_closings_month_check" CHECK (EXTRACT(DAY FROM "month") = 1);

-- Snapshot lúc chốt: số ngày hợp lệ
ALTER TABLE "monthly_tiers" ADD CONSTRAINT "monthly_tiers_days_check"
  CHECK ("required_days" >= 0 AND "on_time_days" >= 0 AND "on_time_days" <= "required_days");

-- Chốt một lần (A-51): không sửa / xoá tháng đã chốt và hạng đã chốt
CREATE TRIGGER "month_closings_append_only" BEFORE UPDATE OR DELETE ON "month_closings"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();
CREATE TRIGGER "monthly_tiers_append_only" BEFORE UPDATE OR DELETE ON "monthly_tiers"
  FOR EACH ROW EXECUTE FUNCTION forbid_update_delete();
