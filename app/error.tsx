"use client"

import { useEffect } from "react"
import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <TriangleAlert className="size-10 text-destructive" aria-hidden />
      <h1 className="text-xl font-semibold">Có lỗi, vui lòng thử lại</h1>
      <p className="text-muted-foreground">Nếu lỗi lặp lại, chụp màn hình và báo cho HR.{error.digest ? ` Mã: ${error.digest}` : ""}</p>
      <Button onClick={reset}>Thử lại</Button>
    </main>
  )
}
