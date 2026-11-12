import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"
import { requireRole } from "@/lib/auth"
import { findBackOfficeScreen } from "@/lib/navigation"

const screen = findBackOfficeScreen("/solace/counter")
export const metadata: Metadata = { title: screen.title }

export default async function Page() {
  await requireRole("SOLACE_STAFF")
  return <ComingSoon screen={screen} />
}
