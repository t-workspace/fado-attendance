import Link from "next/link"
import { Clock, ShieldOff, Smartphone } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { DeviceState } from "../check"

type SetupState = Exclude<DeviceState, "ACTIVE" | "EXCEPTION">

const CONTENT: Record<SetupState, { icon: LucideIcon; title: string; body: string; cta: string; primary: boolean }> = {
  NONE: {
    icon: Smartphone,
    title: "Đăng ký điện thoại để chấm công",
    body: "Bạn chấm công bằng vân tay / FaceID trên điện thoại của mình. Đăng ký một lần, HR duyệt xong là chấm được.",
    cta: "Đăng ký thiết bị",
    primary: true,
  },
  PENDING: {
    icon: Clock,
    title: "Thiết bị đang chờ HR duyệt",
    body: "Mang điện thoại đã đăng ký đến gặp HR để được duyệt. Duyệt xong là bạn chấm công được ngay.",
    cta: "Xem thiết bị của tôi",
    primary: false,
  },
  REVOKED: {
    icon: ShieldOff,
    title: "Thiết bị đã bị thu hồi",
    body: "Đăng ký lại trên điện thoại bạn đang dùng, HR duyệt xong là chấm công được.",
    cta: "Đăng ký lại thiết bị",
    primary: true,
  },
  EXCEPTION_EXPIRED: {
    icon: Clock,
    title: "Ngoại lệ thiết bị đã hết hạn",
    body: "Đăng ký điện thoại để chấm công, hoặc liên hệ HR nếu bạn chưa có máy phù hợp.",
    cta: "Đăng ký thiết bị",
    primary: true,
  },
}

/**
 * SCR-002 — thay nút Chấm khi server đã biết chắc người này chưa chấm được (BR-003): nói rõ lý do và bước tiếp theo
 * thay vì để bấm rồi mới báo lỗi (STYLE_DESIGN §1 nguyên tắc 4).
 */
export function DeviceSetupCard({ state }: { state: SetupState }) {
  const c = CONTENT[state]
  const Icon = c.icon
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">{c.title}</p>
          <p className="text-sm text-muted-foreground">{c.body}</p>
        </div>
        <Link
          href="/me/device"
          className={cn(buttonVariants({ variant: c.primary ? "default" : "outline", size: "lg" }), "h-12 w-full rounded-xl text-base")}
        >
          {c.cta}
        </Link>
      </CardContent>
    </Card>
  )
}
