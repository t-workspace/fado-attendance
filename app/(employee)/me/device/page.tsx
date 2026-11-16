import type { Metadata } from "next"
import { Smartphone, UserRoundCog } from "lucide-react"
import { isOnboarded } from "@/features/identity/employees"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IosInstallHint } from "@/features/devices/components/ios-install-hint"
import { RegisterDevice } from "@/features/devices/components/register-device"
import { DEVICE_STATUS, MSG_NOT_ONBOARDED } from "@/features/devices/labels"
import { listMyDevices, type MyDevice } from "@/features/devices/queries"
import { PolicyRequiredCard } from "@/features/policy/components/policy-required-card"
import { policyStatus } from "@/features/policy/policy"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { localDate } from "@/lib/time"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Thiết bị của tôi" }

function DeviceRow({ device, note }: { device: MyDevice; note?: string }) {
  const s = DEVICE_STATUS[device.status]
  return (
    <div className="flex items-start gap-3">
      <Smartphone className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{device.label}</span>
          <Badge variant={s.variant}>{s.label}</Badge>
        </div>
        <span className="text-[13px] text-muted-foreground">Đăng ký lúc {formatDateTime(device.createdAt, env.APP_TIMEZONE)}</span>
        {note && <span className="text-sm">{note}</span>}
        {device.reviewNote && device.status !== "PENDING" && (
          <span className="text-[13px] text-muted-foreground">Lý do: {device.reviewNote}</span>
        )}
      </div>
    </div>
  )
}

/** SCR-004 — Thiết bị của tôi (UC-002 · FR-005). Chưa đồng ý nội quy → dẫn tới SCR-005 (BR-021). */
export default async function DevicePage() {
  const user = await requireUser()
  const [devices, policy, onboarded] = await Promise.all([
    listMyDevices(user.id),
    policyStatus(db, user.id, localDate(new Date(), env.APP_TIMEZONE)),
    isOnboarded(db, user.id),
  ])
  const active = devices.find((d) => d.status === "ACTIVE")
  const pending = devices.find((d) => d.status === "PENDING")
  const history = devices.filter((d) => d.status === "REJECTED" || d.status === "REVOKED").slice(0, 5)

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Thiết bị của tôi</h1>
        <p className="text-muted-foreground">Mỗi người chấm công bằng một điện thoại đã được HR duyệt.</p>
      </div>

      {active || pending ? (
        <Card>
          <CardContent className="flex flex-col gap-4">
            {active && <DeviceRow device={active} note="Bạn dùng điện thoại này để chấm công." />}
            {pending && (
              <DeviceRow device={pending} note="Đã gửi HR duyệt. Bạn mang điện thoại này đến gặp HR để được duyệt." />
            )}
          </CardContent>
        </Card>
      ) : null}

      {!onboarded ? (
        // BR-035 — HR hoàn tất onboarding trước (UC-023 → UC-002)
        <Card className="border-warning/50 bg-warning/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRoundCog className="size-5" aria-hidden /> Chờ HR hoàn tất hồ sơ
            </CardTitle>
            <CardDescription className="text-foreground">{MSG_NOT_ONBOARDED}</CardDescription>
          </CardHeader>
        </Card>
      ) : policy.required ? (
        // BR-021 — đăng ký thiết bị cũng cần đồng ý nội quy trước (UC-001: SCR-005 → SCR-004)
        <PolicyRequiredCard action="đăng ký thiết bị" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle>{active || pending ? "Đổi sang điện thoại này" : "Đăng ký điện thoại để chấm công"}</CardTitle>
          <CardDescription>
            {active || pending
              ? "Đăng ký lại trên máy này nếu bạn đổi điện thoại. Thiết bị đang chờ duyệt (nếu có) sẽ được thay; thiết bị đang dùng vẫn dùng được tới khi HR duyệt máy mới."
              : "Mở ứng dụng trên điện thoại của bạn rồi bấm nút dưới. Máy sẽ hỏi vân tay hoặc FaceID một lần để tạo Passkey."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <IosInstallHint />
          <RegisterDevice replace={!!(active || pending)} />
        </CardContent>
      </Card>
      )}

      {history.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Thiết bị trước đây</h2>
          <Card>
            <CardContent className="flex flex-col gap-4">
              {history.map((d) => (
                <DeviceRow key={d.id} device={d} />
              ))}
            </CardContent>
          </Card>
        </section>
      )}
    </>
  )
}
