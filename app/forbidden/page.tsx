import type { Metadata } from "next"
import Link from "next/link"
import { ShieldOff } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = { title: "Không có quyền" }

export default function ForbiddenPage() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <ShieldOff className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-semibold">Bạn không có quyền vào trang này</h1>
      <p className="text-muted-foreground">Nếu bạn cần quyền này, hãy nhờ Admin hệ thống gán vai trò phù hợp.</p>
      <Link href="/" className={buttonVariants()}>
        Về trang chấm công
      </Link>
    </main>
  )
}
