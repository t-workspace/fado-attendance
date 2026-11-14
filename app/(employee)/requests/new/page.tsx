import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { RequestForm } from "@/features/requests/components/request-form"
import { requireUser } from "@/lib/auth"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"

export const metadata: Metadata = { title: "Tạo đơn" }

/** SCR-008 — tạo đơn nghỉ phép / làm việc tại nhà (FR-033, BR-033). */
export default async function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  await requireUser()
  const sp = await searchParams
  const kind = sp.kind === "LEAVE" ? "LEAVE" : "WFH"
  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/requests" aria-label="Quay lại Đơn của tôi" className="-ml-2 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <ChevronLeft aria-hidden />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Tạo đơn</h1>
      </div>
      <RequestForm today={localDate(new Date(), env.APP_TIMEZONE)} initialKind={kind} />
    </>
  )
}
