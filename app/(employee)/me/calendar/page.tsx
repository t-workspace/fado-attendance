import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"
import { EMPLOYEE_SCREENS } from "@/lib/navigation"

const screen = EMPLOYEE_SCREENS.calendar!
export const metadata: Metadata = { title: screen.title }

export default function Page() {
  return <ComingSoon screen={screen} />
}
