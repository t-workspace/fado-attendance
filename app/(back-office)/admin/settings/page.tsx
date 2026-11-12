import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"
import { requireRole } from "@/lib/auth"
import { findBackOfficeScreen } from "@/lib/navigation"

const screen = findBackOfficeScreen("/admin/settings")
export const metadata: Metadata = { title: screen.title }

export default async function Page() {
  await requireRole("ADMIN")
  return <ComingSoon screen={screen} />
}
