import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"
import { requireRole } from "@/lib/auth"
import { findBackOfficeScreen } from "@/lib/navigation"

const screen = findBackOfficeScreen("/hr/rewards-report")
export const metadata: Metadata = { title: screen.title }

export default async function Page() {
  await requireRole("HR", "ADMIN")
  return <ComingSoon screen={screen} />
}
