import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SelfieImage } from "@/features/attendance/components/selfie-image"
import { MSG_SELFIE_EXPIRED } from "@/features/attendance/selfie"
import { selfieUrl } from "@/lib/storage"
import { computeDays } from "@/features/attendance/days"
import { daySymbol } from "@/features/attendance/engine/compute-day"
import { formatDuration } from "@/features/attendance/engine/work-minutes"
import { addDays, formatYmd, isYmd } from "@/features/attendance/engine/workday"
import { DAY_STATUS, formatCredit } from "@/features/attendance/labels"
import { AdjustPointsForm } from "@/features/rewards/components/adjust-points-form"
import { WalletHistory } from "@/features/rewards/components/wallet-history"
import { dayRewards } from "@/features/rewards/daily"
import { BOX_STATUS, BOX_TIER, formatPoints } from "@/features/rewards/labels"
import { getWallet } from "@/features/rewards/wallet"
import { VoidEventButton } from "@/features/attendance/components/void-event-button"
import { requireUser } from "@/lib/auth"
import { can } from "@/lib/permissions"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import { localDate, localTime } from "@/lib/time"

export const metadata: Metadata = { title: "Chi tiết ngày công" }

const SOURCE_LABEL: Record<string, string> = {
  PASSKEY: "Passkey",
  DEVICE_EXCEPTION: "Ngoại lệ thiết bị",
  CORRECTION: "Bù công",
  INCIDENT: "Sự cố",
}

/**
 * SCR-016 — HR xem chi tiết ngày công của một người (UC-013, UC-017): giờ vào/ra, nguồn, trạng thái, điểm của ngày;
 * ví + điều chỉnh điểm tay (FR-019, API-040 — M4-06); selfie lần chấm vào / ra (FR-023, M6-04, M12-05). Bảng công (FR-036) ở M9-04.
 * Gỡ lần chấm nhầm (API-067, PER-023 — PO 18/11/2026): HR và Admin; Admin vào được trang này nhưng không xem selfie / ví (BR-020).
 */
export default async function DayDetailPage({ params, searchParams }: PageProps<"/hr/timesheet/[userId]/[date]">) {
  const actor = await requireUser()
  const canDetail = can(actor, "timesheet.detail")
  const canVoid = can(actor, "attendance.void")
  if (!canDetail && !canVoid) redirect("/forbidden")
  const { userId, date } = await params
  if (!isYmd(date) || !/^[0-9a-f-]{36}$/i.test(userId)) notFound()
  const person = await db.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, email: true } })
  if (!person) notFound()
  const now = new Date()
  const today = localDate(now, env.APP_TIMEZONE)
  const page = Number((await searchParams).page) || 1

  const [[day], events, rewards, wallet] = await Promise.all([
    computeDays(db, { userId, from: date, to: date, today, timeZone: env.APP_TIMEZONE }),
    db.attendanceEvent.findMany({
      where: { userId, workDate: new Date(`${date}T00:00:00.000Z`) },
      orderBy: { occurredAt: "asc" },
      select: {
        id: true, kind: true, occurredAt: true, source: true, voidedAt: true, reason: true, selfieMissing: true,
        selfie: { select: { objectKey: true, expiresAt: true, deletedAt: true } },
      },
    }),
    dayRewards(db, userId, date),
    canDetail ? getWallet(db, actor, { userId, page }) : null,
  ])
  // URL ký 5 phút của ảnh còn hạn — chỉ HR (timesheet.detail, BR-020)
  const selfieUrls = new Map<string, string>()
  if (canDetail) {
    await Promise.all(
      events.map(async (e) => {
        if (e.selfie && !e.selfie.deletedAt && e.selfie.expiresAt > now) selfieUrls.set(e.id, await selfieUrl(e.selfie.objectKey, 300))
      }),
    )
  }
  const status = day ? DAY_STATUS[day.status] : null
  const base = `/hr/timesheet/${userId}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{person.fullName}</h1>
          <p className="text-muted-foreground">
            {person.email} · {formatYmd(date)}
          </p>
        </div>
        <nav aria-label="Đổi ngày" className="flex gap-2">
          <Link href={`${base}/${addDays(date, -1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Ngày trước
          </Link>
          <Link href={`${base}/${today}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Hôm nay
          </Link>
          <Link href={`${base}/${addDays(date, 1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Ngày sau
          </Link>
        </nav>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ngày công</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {day && status && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={status.variant}>{status.label}</Badge>
              {daySymbol(day) && <span className="font-mono">{daySymbol(day)}</span>}
              <span>{formatCredit(day.credit)}</span>
              {day.workMinutes !== null && <span className="text-muted-foreground">· {formatDuration(day.workMinutes)} tính công</span>}
              {day.late && day.lateMinutes > 0 && <Badge variant="warning">Đi muộn {formatDuration(day.lateMinutes)}</Badge>}
              {day.early && <Badge variant="warning">Về sớm {formatDuration(day.earlyMinutes)}</Badge>}
              {day.overtimeMinutes > 0 && <Badge variant="info">Dư công {formatDuration(day.overtimeMinutes)}</Badge>}
              {day.offdayMinutes > 0 && <Badge variant="info">Tăng ca {formatDuration(day.offdayMinutes)}</Badge>}
              {day.after20h && <Badge variant="warning">Ra sau giờ đóng chấm</Badge>}
            </div>
          )}
          {events.length === 0 ? (
            <p className="text-muted-foreground">Không có lần chấm nào.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="w-16 font-semibold tabular-nums">{localTime(e.occurredAt, env.APP_TIMEZONE)}</span>
                  <span>{e.kind === "IN" ? "Chấm vào" : "Chấm ra"}</span>
                  <Badge variant="outline">{SOURCE_LABEL[e.source] ?? e.source}</Badge>
                  {e.voidedAt && <Badge variant="secondary">Đã gỡ / thay thế</Badge>}
                  {e.reason && <span className="text-muted-foreground">{e.reason}</span>}
                  {/* FR-023 — selfie của lần chấm vào / ra (chỉ HR — M12-05) */}
                  {e.selfieMissing && <Badge variant="warning">Thiếu selfie</Badge>}
                  {canVoid && !e.voidedAt && actor.id !== userId && (
                    <span className="ml-auto">
                      <VoidEventButton eventId={e.id} label={`${e.kind === "IN" ? "Chấm vào" : "Chấm ra"} ${localTime(e.occurredAt, env.APP_TIMEZONE)}`} />
                    </span>
                  )}
                  {/* Ảnh hiện sẵn (URL ký 5 phút, tạo lúc mở trang); bấm để xem cỡ lớn. Quá 60 ngày → báo hết hạn (AC-080) */}
                  {canDetail && e.selfie && (
                    <span className="basis-full">
                      {!selfieUrls.has(e.id) ? (
                        <span className="text-muted-foreground">{MSG_SELFIE_EXPIRED}</span>
                      ) : (
                        <SelfieImage src={selfieUrls.get(e.id)!} alt={`Ảnh selfie lúc ${e.kind === "IN" ? "chấm vào" : "chấm ra"}`} />
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-1">
            <p className="font-medium">Điểm của ngày</p>
            {!rewards.box && !rewards.overtime && rewards.milestones.length === 0 && <p className="text-muted-foreground">Không có điểm.</p>}
            {rewards.box && (
              <p>
                Hộp {BOX_TIER[rewards.box.tier]}: quay {rewards.box.pointsDrawn}, giữ {rewards.box.points} · {BOX_STATUS[rewards.box.status]}
                {rewards.box.status === "CREDITED" ? ` (vào ví ${rewards.box.credited})` : ""}
              </p>
            )}
            {rewards.overtime && <p>Dư công: +{rewards.overtime.points}</p>}
            {rewards.milestones.map((m) => (
              <p key={m.level}>
                Chuỗi 🔥 ngày {m.level}: +{m.amount}
              </p>
            ))}
          </div>
        </CardContent>
      </Card>

      {wallet && (
      <Card>
        <CardHeader>
          <CardTitle>Ví điểm · {formatPoints(wallet.balance)} điểm</CardTitle>
          <CardDescription>Điều chỉnh là một giao dịch mới có lý do, ghi vào nhật ký; không sửa / xoá giao dịch cũ.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <AdjustPointsForm key={`${userId}-${date}`} userId={userId} workDate={date} self={actor.id === userId} />
          <WalletHistory wallet={wallet} hrefForPage={(p) => `${base}/${date}?page=${p}`} timeZone={env.APP_TIMEZONE} />
        </CardContent>
      </Card>
      )}
    </div>
  )
}
