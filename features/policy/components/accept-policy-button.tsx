"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { acceptPolicy } from "../actions"

/** SCR-005 — "Tôi đã đọc và đồng ý" (API-014). Xong → về trang Chấm công. */
export function AcceptPolicyButton({ policyVersionId }: { policyVersionId: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-2">
      <Button
        size="lg"
        className="h-12 w-full rounded-xl text-base"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null)
            const r = await acceptPolicy({ policyVersionId })
            if (!r.ok) return setError(r.error.message)
            router.push("/")
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden />} Tôi đã đọc và đồng ý
      </Button>
      {error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
