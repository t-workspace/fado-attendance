# MOD-07 Solace Redemption

Danh mục quà, phiếu đổi quà, báo cáo chi phí (FR-039 → FR-041, BR-029, BR-030 — Epic M10).

- `engine.ts` — hàm thuần: giá điểm (giá ÷ hệ số, làm tròn lên bội số 10), món đổi được, lý do chặn, mức ngân sách.
- `catalog.ts` — danh mục + giá điểm tính khi đọc (API-047, API-048, API-051).
- `redemptions.ts` — phiếu giữ điểm 15 phút, quầy xác nhận ghi giao dịch REDEMPTION âm, hết hạn đánh dấu khi gặp (API-049, API-050).
- `tickets.ts` — Ticket đổi điểm PENDING → CONFIRMED | REJECTED | CANCELLED, giữ điểm, trừ một lần khi xác nhận (SCR-010, SCR-032).
- `budget.ts` — báo cáo chi phí tháng, ngân sách, tạm dừng hộp điểm khi vượt (API-052, API-053).
- `actions.ts` — server action (kiểm quyền ở server); `components/` — SCR-010, SCR-017, SCR-021, SCR-022.
- Module khác chỉ dùng phần export công khai (ví điểm dùng `heldPoints`; `openBox` dùng `boxPaused`).
