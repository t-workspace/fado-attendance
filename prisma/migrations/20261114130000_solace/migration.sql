-- CreateEnum
CREATE TYPE "solace_availability" AS ENUM ('AVAILABLE', 'OUT_OF_STOCK');

-- CreateEnum
CREATE TYPE "redemption_status" AS ENUM ('HELD', 'DELIVERED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "budget_on_exceed" AS ENUM ('WARN', 'PAUSE_BOX');

-- AlterTable
ALTER TABLE "point_transactions" ADD COLUMN     "redemption_id" UUID;

-- CreateTable
CREATE TABLE "solace_items" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_vnd" INTEGER NOT NULL,
    "is_addon" BOOLEAN NOT NULL DEFAULT false,
    "availability" "solace_availability" NOT NULL DEFAULT 'AVAILABLE',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "solace_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "redemptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "price_vnd_snapshot" INTEGER NOT NULL,
    "points_snapshot" INTEGER NOT NULL,
    "status" "redemption_status" NOT NULL DEFAULT 'HELD',
    "qr_token" TEXT NOT NULL,
    "short_code" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "confirmed_by_id" UUID,
    "confirmed_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "idempotency_key" TEXT NOT NULL,
    "local_date" DATE GENERATED ALWAYS AS (((created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'::text))::date) STORED,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_budgets" (
    "month" DATE NOT NULL,
    "budget_vnd" BIGINT NOT NULL,
    "on_exceed" "budget_on_exceed" NOT NULL DEFAULT 'WARN',
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "monthly_budgets_pkey" PRIMARY KEY ("month")
);

-- CreateIndex
CREATE UNIQUE INDEX "solace_items_name_key" ON "solace_items"("name");

-- CreateIndex
CREATE UNIQUE INDEX "redemptions_qr_token_key" ON "redemptions"("qr_token");

-- CreateIndex
CREATE UNIQUE INDEX "redemptions_idempotency_key_key" ON "redemptions"("idempotency_key");

-- CreateIndex
CREATE INDEX "redemptions_user_id_local_date_idx" ON "redemptions"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "redemptions_status_expires_at_idx" ON "redemptions"("status", "expires_at");

-- CreateIndex
CREATE INDEX "redemptions_item_id_idx" ON "redemptions"("item_id");

-- CreateIndex
CREATE INDEX "redemptions_confirmed_by_id_idx" ON "redemptions"("confirmed_by_id");

-- CreateIndex
CREATE INDEX "monthly_budgets_updated_by_id_idx" ON "monthly_budgets"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "point_transactions_redemption_id_key" ON "point_transactions"("redemption_id");

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_redemption_id_fkey" FOREIGN KEY ("redemption_id") REFERENCES "redemptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "solace_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemptions" ADD CONSTRAINT "redemptions_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_budgets" ADD CONSTRAINT "monthly_budgets_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ===== Viết tay (CLAUDE.md: CHECK / unique một phần viết SQL trong migration) =====

-- FR-039 / BR-029 — danh mục
ALTER TABLE "solace_items"
  ADD CONSTRAINT "solace_items_price_check" CHECK ("price_vnd" > 0 AND "price_vnd" <= 10000000),
  ADD CONSTRAINT "solace_items_name_check" CHECK (length(btrim("name")) BETWEEN 1 AND 100);

-- FR-040 / BR-029 — phiếu đổi quà
ALTER TABLE "redemptions"
  ADD CONSTRAINT "redemptions_price_check" CHECK ("price_vnd_snapshot" > 0),
  ADD CONSTRAINT "redemptions_points_check" CHECK ("points_snapshot" > 0),
  ADD CONSTRAINT "redemptions_short_code_check" CHECK ("short_code" ~ '^[0-9]{6}$'),
  ADD CONSTRAINT "redemptions_expires_check" CHECK ("expires_at" > "created_at"),
  -- Đã giao ⇔ có người xác nhận + giờ xác nhận; quầy không tự xác nhận phiếu của mình (BR-001)
  ADD CONSTRAINT "redemptions_delivered_check" CHECK (("status" = 'DELIVERED') = ("confirmed_by_id" IS NOT NULL AND "confirmed_at" IS NOT NULL)),
  ADD CONSTRAINT "redemptions_not_self_confirm_check" CHECK ("confirmed_by_id" IS NULL OR "confirmed_by_id" <> "user_id"),
  ADD CONSTRAINT "redemptions_closed_check" CHECK (("status" = 'HELD') = ("closed_at" IS NULL));

-- Mã 6 số chỉ cần duy nhất trong các phiếu đang giữ (quầy gõ tay)
CREATE UNIQUE INDEX "redemptions_short_code_held" ON "redemptions"("short_code") WHERE "status" = 'HELD';

-- Giao dịch trừ điểm đổi quà luôn gắn đúng một phiếu
ALTER TABLE "point_transactions"
  ADD CONSTRAINT "point_transactions_redemption_check" CHECK (("source" = 'REDEMPTION') = ("redemption_id" IS NOT NULL));

-- FR-041 / BR-030 — ngân sách tháng
ALTER TABLE "monthly_budgets"
  ADD CONSTRAINT "monthly_budgets_amount_check" CHECK ("budget_vnd" > 0),
  ADD CONSTRAINT "monthly_budgets_month_check" CHECK (EXTRACT(DAY FROM "month") = 1);

-- Seed danh mục PROPOSAL Phụ lục B (giá 2026-11-11). "Tạm hết" theo danh sách gốc — quầy cập nhật lại ở SCR-022.
INSERT INTO "solace_items" ("id", "name", "price_vnd", "is_addon", "availability", "updated_at") VALUES
  (gen_random_uuid(), 'Trà đá', 5000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), '7up', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Boss coffee lon', 10000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Goodmood chai', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Nước ép cam', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Pepsi lon', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Pepsi kem dâu', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Pepsi phúc bồn tử', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Rockstar lon', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Sting chai', 10000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Sting lon', 10000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Sting vàng lon', 10000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Dừa trái', 12000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh cookie chocolate', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh giò', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Cơm cháy chà bông trứng muối', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Hạt dẻ cười', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Hạt điều', 15000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Hạt điều tẩm vị', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Kẹo matcha sữa', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mì bò cải chua YESMOM', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mì lẩu thái LIFECUP', 15000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Mì sườn heo YESMOM', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mì tôm chua cay YESMOM', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Trà tắc', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Trà chanh', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Việt quất sấy', 15000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh bao 1 trứng cút', 17000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Cà phê đen', 18000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh bao xúc xích phô mai', 20000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Cà phê sữa', 20000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'RedBull Thái', 20000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Trà chanh đào', 20000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bạc xỉu', 22000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Cà phê sữa tươi', 22000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh bao & nước cam', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh bao & nước ngọt', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh bao trứng muối', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Chocolate', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Matcha latte', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mỳ ly & nước cam', 25000, false, 'OUT_OF_STOCK', now()),
  (gen_random_uuid(), 'Mỳ ly & nước ngọt', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Soda dâu', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Soda dâu tằm', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Soda việt quất', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Sữa chua dâu tằm', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Sữa chua việt quất', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Sữa chua đào', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Trà đào Hibiscus', 25000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh giò & cà phê sữa', 30000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Bánh giò & cà phê đen', 30000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mint chocolate', 30000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mỳ ly & cà phê sữa', 30000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Mỳ ly & cà phê đen', 30000, false, 'AVAILABLE', now()),
  (gen_random_uuid(), 'Tẩy đá size M', 2000, true, 'AVAILABLE', now())
ON CONFLICT ("name") DO NOTHING;
