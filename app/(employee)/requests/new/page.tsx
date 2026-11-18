import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { isYmd } from "@/features/attendance/engine/workday"
import { ApproverNote } from "@/features/requests/components/approver-note"
import { RequestForm, type FormKind } from "@/features/requests/components/request-form"
import { approverOf } from "@/features/requests/requests"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/auth"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"

export const metadata: Metadata = { title: "Tạo đơn" }

const KINDS: FormKind[] = ["LEAVE", "WFH", "TRIP", "CORRECTION", "OFFDAY"]

/** SCR-008 — tạo đơn nghỉ phép / làm việc tại nhà / công tác / bù công / làm ngày nghỉ (FR-025, FR-033, FR-034, FR-052). `?kind=&date=` */
export default async function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  const user = await requireUser()
  const sp = await searchParams
  const kind = KINDS.find((k) => k === sp.kind) ?? "LEAVE"
  const date = typeof sp.date === "string" && isYmd(sp.date) ? sp.date : undefined
  return (
    <>
      <div className="flex items-center gap-2">
        <Link href="/requests" aria-label="Quay lại Đơn của tôi" className="-ml-2 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <ChevronLeft aria-hidden />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Tạo đơn</h1>
      </div>
      <ApproverNote approver={await approverOf(db, user.id)} />
      <RequestForm today={localDate(new Date(), env.APP_TIMEZONE)} initialKind={kind} initialDate={date} />
    </>
  )
}
