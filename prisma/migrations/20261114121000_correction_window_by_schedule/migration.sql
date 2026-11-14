-- M12-02 — khung giờ đơn bù công theo giờ làm việc HR cấu hình (`work_schedules`: bắt đầu tính công → chốt công), kiểm ở
-- `correctionError`. Database chỉ giữ điều không đổi: giờ đề nghị nằm trong đúng ngày công (giờ VN).
ALTER TABLE "correction_requests"
  DROP CONSTRAINT "correction_requests_in_window_check",
  DROP CONSTRAINT "correction_requests_out_window_check";
ALTER TABLE "correction_requests"
  ADD CONSTRAINT "correction_requests_in_window_check" CHECK ("requested_in_at" IS NULL OR
    ("requested_in_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = "work_date"),
  ADD CONSTRAINT "correction_requests_out_window_check" CHECK ("requested_out_at" IS NULL OR
    ("requested_out_at" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = "work_date");
