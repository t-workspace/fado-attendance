import type { Metadata } from "next"
import { headers } from "next/headers"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { OfficeNetworkForm, OfficeNetworkRowItem } from "@/features/attendance/components/office-networks"
import { listOfficeNetworks, matchNetwork } from "@/features/attendance/networks"
import { requireRole } from "@/lib/auth"
import { clientIpFrom } from "@/lib/client-ip"
import { db } from "@/lib/db"
import { env } from "@/lib/env"

export const metadata: Metadata = { title: "Cấu hình" }

const MATCH_LABEL = { ALLOW: "Đang ở mạng văn phòng", BLOCK: "Mạng bị chặn", NONE: "Ngoài mạng văn phòng" } as const

/**
 * SCR-019 — Admin cấu hình (UC-008). Mạng văn phòng (FR-010, M2-01). Lịch lễ (M3-01), lời chúc (M4-02),
 * quy tắc điểm (M4-01), nội quy (M6-01), ngân sách (M10-03) thêm vào trang này ở các task đó.
 */
export default async function SettingsPage() {
  await requireRole("ADMIN")
  const ip = clientIpFrom((await headers()).get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS)
  const [networks, match] = await Promise.all([listOfficeNetworks(db), matchNetwork(db, ip)])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cấu hình</h1>
        <p className="text-muted-foreground">Thay đổi có hiệu lực ngay và được ghi vào nhật ký thao tác.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mạng văn phòng</CardTitle>
          <CardDescription>
            Chỉ nhận lần chấm từ IP thuộc dải &quot;Văn phòng&quot; và không thuộc dải &quot;Chặn&quot; (VD IP đi ra của VPN công ty). Hỗ trợ IPv4 và IPv6.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Máy bạn lúc này:</span>
            <span className="font-mono">{ip ?? "không xác định"}</span>
            <Badge variant={match === "ALLOW" ? "success" : match === "BLOCK" ? "destructive" : "secondary"}>{MATCH_LABEL[match]}</Badge>
          </div>
          <OfficeNetworkForm suggestIp={ip} />
          {networks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa có dải IP nào — chưa ai chấm công được. Thêm IP văn phòng (Q-17) trước khi cho dùng thử.
            </p>
          ) : (
            <div className="flex flex-col divide-y rounded-lg border p-3">
              {networks.map((n) => (
                <OfficeNetworkRowItem key={n.id} row={n} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
