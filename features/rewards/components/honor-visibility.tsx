"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { setHonorHidden } from "../actions"

/** SCR-026 — tự ẩn / hiện tên mình trên trang Vinh danh (API-066, BR-037). Một nút gọn ở cuối trang (PO 17/11: ít chữ). */
export function HonorVisibility({ hidden }: { hidden: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="flex flex-col items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null)
            const r = await setHonorHidden({ hidden: !hidden })
            if (!r.ok) return setError(r.error.message)
            router.refresh()
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
        {hidden ? "Hiện tên tôi khi đạt Kim cương" : "Ẩn tên tôi khỏi vinh danh"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
