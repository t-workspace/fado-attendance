-- CreateEnum
CREATE TYPE "redemption_ticket_status" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "point_transactions" ADD COLUMN     "ticket_id" UUID;

-- CreateTable
CREATE TABLE "redemption_tickets" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "redemption_ticket_status" NOT NULL DEFAULT 'PENDING',
    "total_points" INTEGER NOT NULL,
    "reject_reason" TEXT,
    "handled_by_id" UUID,
    "handled_at" TIMESTAMPTZ(6),
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "redemption_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "redemption_ticket_lines" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "price_vnd_snapshot" INTEGER NOT NULL,
    "unit_points" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "redemption_ticket_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "redemption_tickets_code_key" ON "redemption_tickets"("code");

-- CreateIndex
CREATE UNIQUE INDEX "redemption_tickets_idempotency_key_key" ON "redemption_tickets"("idempotency_key");

-- CreateIndex
CREATE INDEX "redemption_tickets_status_created_at_idx" ON "redemption_tickets"("status", "created_at");

-- CreateIndex
CREATE INDEX "redemption_tickets_user_id_created_at_idx" ON "redemption_tickets"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "redemption_tickets_handled_by_id_idx" ON "redemption_tickets"("handled_by_id");

-- CreateIndex
CREATE INDEX "redemption_ticket_lines_item_id_idx" ON "redemption_ticket_lines"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "redemption_ticket_lines_ticket_id_item_id_key" ON "redemption_ticket_lines"("ticket_id", "item_id");

-- CreateIndex
CREATE UNIQUE INDEX "point_transactions_ticket_id_key" ON "point_transactions"("ticket_id");

-- AddForeignKey
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "redemption_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemption_tickets" ADD CONSTRAINT "redemption_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemption_tickets" ADD CONSTRAINT "redemption_tickets_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemption_ticket_lines" ADD CONSTRAINT "redemption_ticket_lines_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "redemption_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "redemption_ticket_lines" ADD CONSTRAINT "redemption_ticket_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "solace_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- CHECK / ràng buộc nghiệp vụ (SQL tay — SYSTEM_DESIGN §4.7)
ALTER TABLE "redemption_tickets"
  ADD CONSTRAINT "redemption_tickets_code_check" CHECK ("code" ~ '^DD-[A-Z0-9]{6}$'),
  ADD CONSTRAINT "redemption_tickets_points_check" CHECK ("total_points" > 0),
  -- đã xử lý (khác PENDING) ⇔ có thời điểm xử lý
  ADD CONSTRAINT "redemption_tickets_handled_check" CHECK (("status" = 'PENDING') = ("handled_at" IS NULL)),
  -- xác nhận / từ chối bắt buộc có người xử lý; huỷ do nhân viên tự làm nên không có người xử lý
  ADD CONSTRAINT "redemption_tickets_handler_check" CHECK (("status" IN ('CONFIRMED', 'REJECTED')) = ("handled_by_id" IS NOT NULL)),
  -- từ chối bắt buộc có lý do
  ADD CONSTRAINT "redemption_tickets_reject_reason_check" CHECK (("status" = 'REJECTED') = ("reject_reason" IS NOT NULL AND length(btrim("reject_reason")) > 0)),
  -- người xử lý không phải chủ Ticket (BR-001)
  ADD CONSTRAINT "redemption_tickets_not_self_check" CHECK ("handled_by_id" IS NULL OR "handled_by_id" <> "user_id");

ALTER TABLE "redemption_ticket_lines"
  ADD CONSTRAINT "redemption_ticket_lines_qty_check" CHECK ("quantity" BETWEEN 1 AND 20),
  ADD CONSTRAINT "redemption_ticket_lines_points_check" CHECK ("unit_points" > 0),
  ADD CONSTRAINT "redemption_ticket_lines_price_check" CHECK ("price_vnd_snapshot" > 0);

-- Giao dịch REDEMPTION phải gắn đúng một nguồn: phiếu cũ (redemption_id) hoặc Ticket (ticket_id)
ALTER TABLE "point_transactions" DROP CONSTRAINT "point_transactions_redemption_check";
ALTER TABLE "point_transactions"
  ADD CONSTRAINT "point_transactions_redemption_check"
  CHECK (("source" = 'REDEMPTION') = ("redemption_id" IS NOT NULL OR "ticket_id" IS NOT NULL) AND NOT ("redemption_id" IS NOT NULL AND "ticket_id" IS NOT NULL));
