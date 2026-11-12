import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pt-4" aria-busy="true" aria-label="Đang tải">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-16 w-full rounded-2xl" />
    </div>
  )
}
