import { Badge } from "@/components/ui/badge"

/** BR-036 — đơn còn chờ nhưng có ngày thuộc kỳ đã chốt công: không duyệt / hủy được nữa. */
export function PeriodLockedBadge() {
  return (
    <Badge variant="secondary" title="Chốt công ngày 27 — đơn này không duyệt / hủy được nữa">
      Quá hạn chốt công
    </Badge>
  )
}
