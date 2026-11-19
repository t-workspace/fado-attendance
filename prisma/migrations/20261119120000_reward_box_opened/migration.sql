-- Hộp quà chỉ mở một lần mỗi ngày: lưu lúc mở ở server (trước đây chỉ nhớ trên từng trình duyệt)
ALTER TABLE "reward_boxes" ADD COLUMN "opened_at" TIMESTAMPTZ(6);
