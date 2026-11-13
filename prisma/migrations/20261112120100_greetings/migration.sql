-- M4-02 (FR-013): kho lời chúc sáng / tạm biệt

-- CreateEnum
CREATE TYPE "greeting_kind" AS ENUM ('MORNING', 'GOODBYE');

-- CreateTable
CREATE TABLE "greetings" (
    "id" UUID NOT NULL,
    "kind" "greeting_kind" NOT NULL,
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "greetings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "greetings_kind_active_idx" ON "greetings"("kind", "active");

-- ===== Viết tay (SYSTEM_DESIGN §4.7) =====

ALTER TABLE "greetings" ADD CONSTRAINT "greetings_text_check" CHECK (length(btrim("text")) BETWEEN 1 AND 200);

-- Seed kho câu mặc định (Admin sửa ở SCR-019). Biến: {ten}, {chuoi}, {diem}, {gio_lam}.
INSERT INTO "greetings" ("id", "kind", "text", "updated_at") VALUES
  (gen_random_uuid(), 'MORNING', 'Chào buổi sáng {ten}! Hôm nay chắc chắn sẽ là một ngày tuyệt vời ☀️', now()),
  (gen_random_uuid(), 'MORNING', '{ten} ơi, cà phê chưa? Chúc bạn làm việc thật năng suất ☕', now()),
  (gen_random_uuid(), 'MORNING', 'Đến rồi! Chào {ten}, chúc một ngày nhiều niềm vui 🌻', now()),
  (gen_random_uuid(), 'MORNING', 'Chào {ten}! Bắt đầu ngày mới thật nhẹ nhàng nhé 🌤️', now()),
  (gen_random_uuid(), 'MORNING', 'Xin chào {ten}! Fado vui hơn khi có bạn ở đây 💙', now()),
  (gen_random_uuid(), 'MORNING', 'Chào {ten}! Năng lượng sáng nay: 100% ⚡', now()),
  (gen_random_uuid(), 'GOODBYE', 'Hẹn mai gặp lại, {ten}! Hôm nay bạn làm {gio_lam} 👋', now()),
  (gen_random_uuid(), 'GOODBYE', 'Vất vả rồi {ten}! {gio_lam} làm việc — về nghỉ ngơi thôi 🌙', now()),
  (gen_random_uuid(), 'GOODBYE', 'Tạm biệt {ten}! Về nhà an toàn nhé 🏠', now()),
  (gen_random_uuid(), 'GOODBYE', 'Cảm ơn {ten} vì một ngày cố gắng! Hẹn gặp lại ngày mai ✨', now()),
  (gen_random_uuid(), 'GOODBYE', '{ten} ơi, nghỉ ngơi thật tốt nhé — mai lại chiến tiếp 💪', now());
