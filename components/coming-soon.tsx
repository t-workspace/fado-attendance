import { Construction } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { Screen } from "@/lib/navigation"

/** Trang "sắp có" — màn hình đã có chỗ trong menu, chức năng làm theo docs/BACKLOG.md. */
export function ComingSoon({ screen }: { screen: Screen }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{screen.title}</h1>
        <p className="text-muted-foreground">{screen.description}</p>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Construction className="size-5 text-muted-foreground" aria-hidden />
            <CardTitle>Sắp có</CardTitle>
          </div>
          <CardDescription>Màn hình này sẽ được làm ở việc {screen.task} trong backlog.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge variant="secondary">{screen.id}</Badge>
          <Badge variant="outline">{screen.uc}</Badge>
          <Badge variant="outline">{screen.fr}</Badge>
        </CardContent>
      </Card>
    </div>
  )
}
