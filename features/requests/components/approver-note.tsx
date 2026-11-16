import { TriangleAlert, UserCheck } from "lucide-react"

/** SCR-008 — ai duyệt đơn của tôi (BR-034). Chưa có quản lý: đơn vẫn gửi được, chờ tới khi HR gán (SCR-024). */
export function ApproverNote({ approver }: { approver: { fullName: string } | null }) {
  if (approver)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <UserCheck className="size-4 shrink-0" aria-hidden />
        <span>
          Người duyệt đơn: <b className="font-medium text-foreground">{approver.fullName}</b>
        </span>
      </p>
    )
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/15 p-3 text-sm">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>Bạn chưa có quản lý duyệt đơn. Đơn vẫn gửi được và chờ tới khi HR gán quản lý cho bạn — báo HR nếu cần gấp.</span>
    </p>
  )
}
