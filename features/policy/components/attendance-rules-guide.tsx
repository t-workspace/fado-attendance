import Link from "next/link"
import {
  Briefcase, CalendarClock, Camera, CircleAlert, Clock, Fingerprint, Flame, Gift, House, LogIn, LogOut, ShieldCheck, Smartphone, Wifi,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { WorkDayTimeline } from "@/features/attendance/components/work-day-timeline"
import { computeDay, daySymbol, type DayEvent } from "@/features/attendance/engine/compute-day"
import { formatDuration, formatHm, type WorkRules } from "@/features/attendance/engine/work-minutes"
import { DAY_STATUS, formatCredit } from "@/features/attendance/labels"
import { CORRECTION_DEADLINE_WORKDAYS } from "@/features/requests/engine/requests"
import { startOfLocalDay } from "@/lib/time"

/**
 * SCR-005 tab "Quy tắc chấm công" (M12-06, PO 14/11) — sinh từ giờ làm việc HR đang đặt (SCR-023), nên luôn khớp với cách
 * app tính. Các ví dụ tính bằng chính `computeDay` (không viết tay), đổi giờ là ví dụ đổi theo.
 */

const SAMPLE_DATE = "2026-11-16" // một Thứ 2 bất kỳ — chỉ để chạy ví dụ
const SAMPLE_TODAY = "2026-11-17"

function example(rules: WorkRules, timeZone: string, inMin: number | null, outMin: number | null) {
  const base = startOfLocalDay(SAMPLE_DATE, timeZone)!.getTime()
  const ev = (kind: DayEvent["kind"], m: number): DayEvent => ({ kind, occurredAt: new Date(base + m * 60_000), source: "PASSKEY" })
  const events = [...(inMin !== null ? [ev("IN", inMin)] : []), ...(outMin !== null ? [ev("OUT", outMin)] : [])]
  return computeDay({ date: SAMPLE_DATE, today: SAMPLE_TODAY, timeZone, events, rules })
}

function Section({ icon: Icon, title, description, children }: { icon: typeof Clock; title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="size-5 text-primary" aria-hidden /> {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function AttendanceRulesGuide({ rules, timeZone }: { rules: WorkRules; timeZone: string }) {
  const hm = formatHm
  const examples = [
    { title: "Đến sớm, về đúng giờ", inMin: rules.workStart - 10, outMin: rules.workEnd },
    { title: "Đi muộn, ở lại bù cho đủ 8 tiếng", inMin: rules.workStart + 25, outMin: rules.workEnd + 25 },
    { title: "Vào sau hạn vào muộn", inMin: rules.lateLimit + 15, outMin: Math.min(rules.checkClose, rules.lateLimit + 15 + 540) },
    { title: "Về sớm sau nửa ngày", inMin: rules.workStart, outMin: rules.lunchEnd + 60 },
    { title: "Làm chưa đủ 4 tiếng", inMin: rules.workStart, outMin: rules.workStart + 150 },
    { title: "Quên chấm ra", inMin: rules.workStart - 5, outMin: null },
  ].map((e) => ({ ...e, day: example(rules, timeZone, e.inMin, e.outMin) }))

  const symbols: { symbol: string; variant: "success" | "warning" | "destructive" | "info" | "secondary"; name: string; when: string; credit: string }[] = [
    { symbol: "X", variant: "success", name: "Đúng giờ / đủ công", when: `Vào đến ${hm(rules.workStart)}, làm đủ 8 tiếng`, credit: "1" },
    { symbol: "M", variant: "warning", name: "Đi muộn", when: `Vào sau ${hm(rules.workStart)} đến ${hm(rules.lateLimit)}, làm đủ 8 tiếng`, credit: "1" },
    { symbol: "½", variant: "warning", name: "Nửa ngày", when: `Làm 4–8 tiếng, hoặc vào sau ${hm(rules.lateLimit)}`, credit: "0,5" },
    { symbol: "V", variant: "destructive", name: "Vắng / thiếu công", when: "Không chấm, làm dưới 4 tiếng, hoặc quên chấm ra", credit: "0" },
    { symbol: "P · P½", variant: "info", name: "Nghỉ phép", when: "Đơn nghỉ phép đã duyệt; P½ được 0,5 nếu làm đủ 4 tiếng nửa còn lại", credit: "0 · 0,5" },
    { symbol: "CT", variant: "info", name: "Công tác", when: "Đơn công tác đã duyệt", credit: "1" },
    { symbol: "L", variant: "secondary", name: "Lễ / nghỉ bù", when: "Theo lịch công ty", credit: "1" },
  ]

  const cases: { icon: typeof Clock; q: string; a: React.ReactNode }[] = [
    {
      icon: CalendarClock,
      q: "Quên chấm vào hoặc chấm ra",
      a: (
        <>
          Tạo <Link className="font-medium text-primary underline-offset-2 hover:underline" href="/requests/new?kind=CORRECTION">đơn bù công</Link> trong{" "}
          {CORRECTION_DEADLINE_WORKDAYS} ngày làm việc, ghi giờ thật trong khung {hm(rules.checkOpen)}–{hm(rules.checkClose)}. HR duyệt xong ngày đó tính lại, ký hiệu
          có thêm ·BC; chuỗi 🔥 được giữ tối đa 2 lần mỗi tháng.
        </>
      ),
    },
    {
      icon: LogOut,
      q: "Lỡ bấm Chấm ra quá sớm",
      a: "Mỗi ngày chỉ chấm ra một lần, nên không bấm lại được. Cuối ngày tạo đơn bù công với giờ ra thật — HR duyệt thì giờ ra cũ được thay.",
    },
    {
      icon: Clock,
      q: `Đến sau ${hm(rules.lateLimit)}`,
      a: `Vẫn chấm vào được, nhưng buổi sáng không tính — ở lại muộn cũng chỉ tối đa ½ công. Nếu biết trước sẽ nghỉ buổi sáng, tạo đơn nghỉ phép nửa ngày.`,
    },
    {
      icon: Smartphone,
      q: "Quên điện thoại, máy hỏng, hết pin",
      a: "Đến gặp HR để HR chấm hộ (bắt buộc lý do, ghi nhật ký). Ngày chấm hộ có ·CH, giữ chuỗi như bù công.",
    },
    {
      icon: Wifi,
      q: "Wi-Fi văn phòng hoặc hệ thống lỗi",
      a: "Bấm “Báo lỗi chấm công” ở mục Tôi. Nếu cả văn phòng bị, HR khai báo sự cố và bù giờ cho mọi người (·SC) — không tính vào hạn mức bù công.",
    },
    {
      icon: House,
      q: "Làm việc tại nhà",
      a: "Tạo đơn WFH (cả ngày / buổi sáng / buổi chiều). Buổi đã duyệt chấm được ngoài Wi-Fi văn phòng; công tính theo giờ chấm, chuỗi 🔥 giữ nhưng không cộng.",
    },
    {
      icon: Briefcase,
      q: "Đi công tác",
      a: "Tạo đơn công tác (nơi đến, mục đích). Ngày đã duyệt tính 1 công, ký hiệu CT, không cần chấm.",
    },
    {
      icon: CircleAlert,
      q: `Bấm Chấm trước ${hm(rules.checkOpen)} hoặc sau ${hm(rules.checkClose)}`,
      a: `App không nhận. Quên chấm ra trước ${hm(rules.checkClose)} thì hôm đó là Thiếu chấm ra — tạo đơn bù công.`,
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Tóm tắt giờ làm */}
      <Card className="bg-primary text-primary-foreground">
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm opacity-85">Giờ làm theo quy định · Thứ 2 – Thứ 7</p>
          <p className="text-4xl font-extrabold tracking-tight tabular-nums">
            {hm(rules.workStart)} – {hm(rules.workEnd)}
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-white/15 px-3 py-1">Chấm được {hm(rules.checkOpen)}–{hm(rules.checkClose)}</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Nghỉ trưa {hm(rules.lunchStart)}–{hm(rules.lunchEnd)}</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Đủ công = 8 tiếng</span>
          </div>
        </CardContent>
      </Card>

      <Section icon={Clock} title="Một ngày công" description="Vào lúc nào thì được tính thế nào.">
        <WorkDayTimeline rules={rules} />
      </Section>

      <Section icon={Fingerprint} title="Mỗi ngày chấm 2 lần" description="Một lần vào, một lần ra — bấm lại không được.">
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: LogIn, title: "Chấm vào", text: `Ở Wi-Fi văn phòng, từ ${hm(rules.checkOpen)}. Chụp selfie, xác thực vân tay / FaceID → mở hộp quà.` },
            { icon: LogOut, title: "Chấm ra", text: `Trước ${hm(rules.checkClose)}. Chụp selfie, xác thực → xem giờ làm và công hôm nay.` },
            { icon: ShieldCheck, title: "Sai thì sửa bằng đơn", text: "Đã chấm ra là hết lượt. Quên / nhầm → đơn bù công, HR duyệt." },
          ].map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-xl border p-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
              <div>
                <p className="flex items-center gap-1.5 font-medium">
                  <s.icon className="size-4" aria-hidden /> {s.title}
                </p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section icon={CalendarClock} title="Ký hiệu trên bảng công" description="Phút làm chỉ tính trong khung chấm, trừ nghỉ trưa.">
        <div className="flex flex-col divide-y">
          {symbols.map((s) => (
            <div key={s.symbol} className="grid grid-cols-[64px_1fr_auto] items-start gap-3 py-2.5 first:pt-0 last:pb-0">
              <Badge variant={s.variant} className="justify-center">{s.symbol}</Badge>
              <div>
                <p className="text-sm font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">{s.when}</p>
              </div>
              <p className="text-right text-sm tabular-nums">
                <span className="font-semibold">{s.credit}</span> <span className="text-xs text-muted-foreground">công</span>
              </p>
            </div>
          ))}
          <p className="pt-2.5 text-xs text-muted-foreground">
            Hậu tố: <b>·BC</b> bù công, <b>·CH</b> HR chấm hộ, <b>·SC</b> sự cố. Chủ nhật không tính công (trừ ngày làm bù).
          </p>
        </div>
      </Section>

      <Section icon={Clock} title="Ví dụ" description={`Tính theo giờ đang áp dụng (${hm(rules.workStart)}–${hm(rules.workEnd)}).`}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {examples.map((e) => {
            const st = DAY_STATUS[e.day.status]
            return (
              <li key={e.title} className="flex flex-col gap-1.5 rounded-xl border p-3">
                <p className="text-sm font-medium">{e.title}</p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  Vào {e.inMin !== null ? hm(e.inMin) : "—"} · Ra {e.outMin !== null ? hm(e.outMin) : "—"}
                  {e.day.workMinutes !== null && ` · làm ${formatDuration(e.day.workMinutes)}`}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={st.variant}>{daySymbol(e.day) || "—"}</Badge>
                  <span className="text-sm">
                    {e.day.tooLate ? "Vào quá muộn" : st.label} · <b>{formatCredit(e.day.credit)}</b>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </Section>

      <Section icon={CircleAlert} title="Khi có tình huống" description="Bấm vào từng mục để xem cách xử lý.">
        <div className="flex flex-col divide-y">
          {cases.map((c) => (
            <details key={c.q} className="group py-1 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <c.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex-1">{c.q}</span>
                <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-3 pl-7 text-sm text-muted-foreground">{c.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Section icon={Gift} title="Điểm thưởng">
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><Gift className="mt-0.5 size-4 shrink-0" aria-hidden /> Mỗi ngày làm việc tự chấm vào (có selfie) được mở một hộp quà.</li>
            <li className="flex gap-2"><Flame className="mt-0.5 size-4 shrink-0" aria-hidden /> Vào đúng giờ liên tiếp → chuỗi 🔥 và điểm mốc chuỗi.</li>
            <li className="flex gap-2"><Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> Làm quá 8 tiếng có điểm dư công (theo quy tắc điểm).</li>
          </ul>
        </Section>
        <Section icon={Camera} title="Ảnh và dữ liệu của bạn">
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><Camera className="mt-0.5 size-4 shrink-0" aria-hidden /> Selfie lúc vào và lúc ra lưu ở máy chủ nội bộ công ty, chỉ HR xem, tự xoá sau 60 ngày.</li>
            <li className="flex gap-2"><Wifi className="mt-0.5 size-4 shrink-0" aria-hidden /> App chỉ kiểm bạn đang dùng Wi-Fi văn phòng — không theo dõi vị trí.</li>
          </ul>
        </Section>
      </div>
    </div>
  )
}
