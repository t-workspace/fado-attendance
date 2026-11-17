import { BadgeCheck } from "lucide-react"
import { cn } from "@/lib/utils"

const SIZE = {
  sm: { box: "size-9 text-xs", badge: "size-4", ring: "ring-2" },
  md: { box: "size-10 text-sm", badge: "size-4", ring: "ring-2" },
  lg: { box: "size-16 text-lg", badge: "size-6", ring: "ring-[3px]" },
} as const

/**
 * FR-051 — avatar người được vinh danh (PO 17/11 lần 4: chuyên nghiệp, trang trọng, theo màu chủ đạo — bỏ vàng kim): vòng
 * `primary` + dấu xác nhận `BadgeCheck` góc dưới. Dùng chung cho avatar của chính mình ở SCR-002 (đầu trang
 * Chấm công, `md`) và SCR-009 (`lg`) — PO 17/11: hai nơi phải đồng bộ (cùng chữ viết tắt `initialsOf`, cùng điều kiện `isHonored`).
 * `honored = false` → avatar thường (nền `primary` nhạt, không vòng).
 */
export function HonorAvatar({
  initials,
  honored = true,
  size = "sm",
  className,
}: {
  initials: string
  honored?: boolean
  size?: keyof typeof SIZE
  className?: string
}) {
  const s = SIZE[size]
  return (
    <span className={cn("relative inline-flex shrink-0", className)} aria-hidden>
      <span
        className={cn(
          "grid place-items-center rounded-full bg-primary/10 font-semibold text-primary",
          s.box,
          honored && cn(s.ring, "ring-primary ring-offset-2 ring-offset-background"),
        )}
      >
        {initials}
      </span>
      {honored && (
        <BadgeCheck
          className={cn("absolute -right-1 -bottom-1 rounded-full bg-background fill-primary text-primary-foreground", s.badge)}
          strokeWidth={2.25}
        />
      )}
    </span>
  )
}
