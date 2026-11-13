import Link from "next/link"
import { FileText } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** SCR-002 / SCR-004 — chưa đồng ý nội quy đang hiệu lực: không có nút Chấm, dẫn tới SCR-005 (BR-021, AC-081, AC-082). */
export function PolicyRequiredCard({ action = "chấm công" }: { action?: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <FileText className="size-6" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">Đọc và đồng ý nội quy để {action}</p>
          <p className="text-sm text-muted-foreground">
            Nội quy chấm công và điều khoản dữ liệu (ảnh, IP) — khoảng 2 phút đọc. Có thắc mắc, bạn liên hệ HR nhé.
          </p>
        </div>
        <Link href="/policy" className={cn(buttonVariants({ size: "lg" }), "h-12 w-full rounded-xl text-base")}>
          Đọc nội quy
        </Link>
      </CardContent>
    </Card>
  )
}
