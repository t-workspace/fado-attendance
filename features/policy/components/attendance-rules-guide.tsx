import Link from "next/link"
import {
  Briefcase, CalendarClock, Camera, ChevronDown, CircleAlert, Clock, Fingerprint, Flame, Gift, House, LogIn, LogOut, ShieldCheck,
  Smartphone, Trophy, Wifi,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { WorkDayTimeline } from "@/features/attendance/components/work-day-timeline"
import { computeDay, daySymbol, type DayEvent } from "@/features/attendance/engine/compute-day"
import { checkWindowLabel, formatClose, formatDuration, formatHm, type WorkRules } from "@/features/attendance/engine/work-minutes"
import { DAY_STATUS, formatCredit } from "@/features/attendance/labels"
import { CORRECTION_DEADLINE_WORKDAYS } from "@/features/requests/engine/requests"
import { startOfLocalDay } from "@/lib/time"

/**
 * SCR-005 phần "Quy tắc chấm công" (M12-06, PO 14/11) — sinh từ giờ làm việc HR đang đặt (SCR-023), nên luôn khớp với cách
 * app tính. Các ví dụ tính bằng chính `computeDay` (không viết tay), đổi giờ là ví dụ đổi theo.
 * Bố cục một cột: khung nhân viên tối đa 480px nên không chia cột theo breakpoint màn hình (PO 16/11).
 * Quy tắc v3 (PO 18/11/2026): công theo buổi, đi muộn / về sớm chỉ ghi nhận, khung chấm 05:00–24:00, làm ngày nghỉ cần đơn.
 */

const SAMPLE_DATE = "2026-11-23" // một Thứ 2 theo quy tắc v3 — chỉ để chạy ví dụ
const SAMPLE_TODAY = "2026-11-24"

function example(rules: WorkRules, timeZone: string, inMin: number | null, outMin: number | null) {
  const base = startOfLocalDay(SAMPLE_DATE, timeZone)!.getTime()
  const ev = (kind: DayEvent["kind"], m: number): DayEvent => ({ kind, occurredAt: new Date(base + m * 60_000), source: "PASSKEY" })
  const events = [...(inMin !== null ? [ev("IN", inMin)] : []), ...(outMin !== null ? [ev("OUT", outMin)] : [])]
  return computeDay({ date: SAMPLE_DATE, today: SAMPLE_TODAY, timeZone, events, rules })
}

export function RulesSection({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id?: string
  icon: typeof Clock
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card id={id} className="scroll-mt-16">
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

/** Mục lục nhảy nhanh tới từng phần — trang dài, chạm là tới */
export const RULE_ANCHORS = [
  { id: "gio-lam", label: "Giờ làm" },
  { id: "cach-cham", label: "Cách chấm" },
  { id: "ky-hieu", label: "Ký hiệu" },
  { id: "vi-du", label: "Ví dụ" },
  { id: "tinh-huong", label: "Tình huống" },
  { id: "diem-du-lieu", label: "Điểm & dữ liệu" },
] as const

export function AttendanceRulesGuide({ rules, timeZone }: { rules: WorkRules; timeZone: string }) {
  const hm = formatHm
  const examples = [
    { title: "Đến sớm, về đúng giờ", inMin: rules.workStart - 10, outMin: rules.workEnd },
    { title: "Đi muộn 25 phút — vẫn đủ công", inMin: rules.workStart + 25, outMin: rules.workEnd },
    { title: "Về sớm 30 phút — vẫn đủ công", inMin: rules.workStart, outMin: rules.workEnd - 30 },
    { title: "Chỉ làm buổi sáng (ra lúc trưa)", inMin: rules.workStart, outMin: rules.lunchStart + 30 },
    { title: "Chỉ làm buổi chiều (vào lúc trưa)", inMin: rules.lunchStart + 30, outMin: rules.workEnd },
    { title: "Quên chấm ra", inMin: rules.workStart - 5, outMin: null },
  ].map((e) => ({ ...e, day: example(rules, timeZone, e.inMin, e.outMin) }))

  const symbols: { symbol: string; variant: "success" | "warning" | "destructive" | "info" | "secondary"; name: string; when: string; credit: string }[] = [
    { symbol: "X", variant: "success", name: "Đủ công", when: `Có mặt cả hai buổi, vào đến ${hm(rules.workStart)}, ra từ ${hm(rules.workEnd)}`, credit: "1" },
    { symbol: "M", variant: "warning", name: "Đi muộn / về sớm", when: "Có mặt cả hai buổi — muộn / sớm chỉ ghi số phút", credit: "1" },
    { symbol: "½", variant: "warning", name: "Nửa ngày", when: `Có mặt một buổi (sáng ${hm(rules.workStart)}–${hm(rules.lunchStart)} hoặc chiều ${hm(rules.lunchEnd)}–${hm(rules.workEnd)})`, credit: "0,5" },
    { symbol: "V", variant: "destructive", name: "Vắng", when: "Không chấm, không có mặt buổi nào, quên chấm ra", credit: "0" },
    { symbol: "P · P½", variant: "info", name: "Nghỉ phép", when: "Đơn đã duyệt; P½ có mặt buổi còn lại được 0,5", credit: "0 · 0,5" },
    { symbol: "CT", variant: "info", name: "Công tác", when: "Đơn đã duyệt", credit: "1" },
    { symbol: "L", variant: "secondary", name: "Lễ / nghỉ bù", when: "Theo lịch công ty", credit: "1" },
    { symbol: "LC · TC", variant: "info", name: "Làm ngày nghỉ", when: "Có đơn đã duyệt: tính công theo buổi (LC) hoặc ghi giờ tăng ca (TC)", credit: "buổi · 0" },
  ]

  const steps = [
    { icon: LogIn, title: "Chấm vào", text: `Từ ${hm(rules.checkOpen)}, ở Wi-Fi văn phòng → selfie → vân tay / FaceID → mở hộp quà` },
    { icon: LogOut, title: "Chấm ra", text: `Trước ${formatClose(rules.checkClose)}, cũng ở Wi-Fi văn phòng + selfie → xem giờ làm và công hôm nay. Ra trước ${hm(rules.workEnd)} app hỏi lại` },
    { icon: ShieldCheck, title: "Sai thì tạo đơn", text: "Mỗi ngày một lần vào, một lần ra. Quên / nhầm → đơn bù công, hoặc nhờ HR / Admin gỡ lần chấm nhầm" },
  ]

  const link = "font-medium text-primary underline-offset-2 hover:underline"
  const cases: { icon: typeof Clock; q: string; a: React.ReactNode }[] = [
    {
      icon: CalendarClock,
      q: "Quên chấm vào hoặc chấm ra",
      a: (
        <>
          Tạo <Link className={link} href="/requests/new?kind=CORRECTION">đơn bù công</Link> trong {CORRECTION_DEADLINE_WORKDAYS} ngày làm việc, ghi giờ thật (
          {checkWindowLabel(rules)}). Quản lý duyệt xong thì ngày đó có ·BC; chuỗi 🔥 được giữ tối đa 2 lần/tháng.
        </>
      ),
    },
    { icon: LogOut, q: "Lỡ chấm ra quá sớm", a: "Không bấm lại được. Cuối ngày tạo đơn bù công với giờ ra thật — quản lý duyệt thì giờ cũ được thay. Bấm nhầm hẳn (chưa làm xong) thì nhờ HR / Admin gỡ lần chấm để chấm lại." },
    { icon: Clock, q: "Đi muộn hoặc về sớm", a: `Vẫn được công của buổi có mặt — chỉ ghi số phút muộn / sớm trên bảng công. Vào từ ${hm(rules.lunchStart)} thì buổi sáng không tính; ra đến ${hm(rules.lunchEnd)} thì buổi chiều không tính. Biết trước thì tạo đơn nghỉ nửa ngày.` },
    { icon: CalendarClock, q: "Đi làm Chủ nhật / ngày lễ", a: "Tạo đơn Làm ngày nghỉ (trước hoặc sau ngày làm) và vẫn chấm vào / ra ở văn phòng. Quản lý duyệt “Tính công” → công theo buổi như ngày thường; “Tăng ca” → giờ làm ghi vào cột tăng ca để tính lương." },
    {
      icon: Smartphone,
      q: "Quên điện thoại, máy hỏng, hết pin",
      a: (
        <>
          Không ai chấm hộ được — mỗi người tự chấm trên máy của mình. Không chấm được thì tạo{" "}
          <Link className={link} href="/requests/new?kind=CORRECTION">đơn bù công</Link> với giờ vào / ra thật; quản lý duyệt xong ngày đó có ·BC.
        </>
      ),
    },
    {
      icon: Wifi,
      q: "Wi-Fi hoặc hệ thống lỗi",
      a: "Bấm “Báo lỗi chấm công” ở mục Tôi. Cả văn phòng bị thì HR khai báo sự cố và bù giờ (·SC), không trừ hạn mức bù công.",
    },
    { icon: House, q: "Làm việc tại nhà", a: "Tạo đơn WFH (cả ngày / sáng / chiều). Buổi đã duyệt không cần chấm — ghi đủ giờ làm, chuỗi 🔥 giữ. WFH một buổi thì buổi còn lại chấm ở văn phòng." },
    { icon: Briefcase, q: "Đi công tác", a: "Tạo đơn công tác. Ngày đã duyệt không cần chấm — ghi đủ giờ làm, 1 công (CT), chuỗi 🔥 giữ." },
    {
      icon: CalendarClock,
      q: "Chốt công ngày 27",
      a: "Kỳ công tính từ ngày 28 tháng trước đến hết ngày 27 tháng này. Từ ngày 28, đơn cho các ngày của kỳ cũ không tạo, hủy hay duyệt được nữa — nhắc manager duyệt trước ngày 27.",
    },
    {
      icon: CircleAlert,
      q: `Chấm ngoài ${checkWindowLabel(rules)}`,
      a: `App báo “Ngoài thời gian làm việc”, không nhận. Quên chấm ra trước ${formatClose(rules.checkClose)} → Thiếu chấm ra, tạo đơn bù công.`,
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Tóm tắt giờ làm */}
      <Card id="gio-lam" className="scroll-mt-16 bg-primary text-primary-foreground">
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm opacity-85">Giờ làm · Thứ 2 – Thứ 7</p>
          <p className="text-4xl font-extrabold tracking-tight tabular-nums">
            {hm(rules.workStart)} – {hm(rules.workEnd)}
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-white/15 px-3 py-1">Chấm {checkWindowLabel(rules)}</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Nghỉ trưa {hm(rules.lunchStart)}–{hm(rules.lunchEnd)}</span>
            <span className="rounded-full bg-white/15 px-3 py-1">2 buổi · mỗi buổi 0,5 công</span>
          </div>
        </CardContent>
      </Card>

      <RulesSection icon={Clock} title="Một ngày công">
        <WorkDayTimeline rules={rules} />
      </RulesSection>

      <RulesSection id="cach-cham" icon={Fingerprint} title="Mỗi ngày chấm 2 lần">
        {/* Các bước xếp dọc có đường nối — đọc từ trên xuống, chữ không bị bẻ cột */}
        <ol className="flex flex-col">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-3 pb-4 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute top-10 bottom-1 left-[18px] w-px bg-border" />}
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <s.icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 pt-1">
                <p className="font-medium">
                  <span className="text-muted-foreground tabular-nums">{i + 1}.</span> {s.title}
                </p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </RulesSection>

      <RulesSection id="ky-hieu" icon={CalendarClock} title="Ký hiệu trên bảng công">
        <div className="flex flex-col divide-y">
          {symbols.map((s) => (
            <div key={s.symbol} className="grid grid-cols-[52px_1fr_auto] items-center gap-3 py-2.5 first:pt-0">
              <Badge variant={s.variant} className="w-full justify-center">{s.symbol}</Badge>
              <div className="min-w-0">
                <p className="text-sm font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">{s.when}</p>
              </div>
              <p className="text-right text-sm tabular-nums">
                <span className="font-semibold">{s.credit}</span> <span className="text-xs text-muted-foreground">công</span>
              </p>
            </div>
          ))}
          <p className="pt-2.5 text-xs text-muted-foreground">
            <b>·BC</b> bù công · <b>·SC</b> sự cố. Chủ nhật không tính công, trừ khi có đơn Làm ngày nghỉ được duyệt.
          </p>
        </div>
      </RulesSection>

      <RulesSection id="vi-du" icon={Clock} title="Ví dụ" description={`Theo giờ đang áp dụng ${hm(rules.workStart)}–${hm(rules.workEnd)}`}>
        <ul className="flex flex-col divide-y">
          {examples.map((e) => {
            const st = DAY_STATUS[e.day.status]
            return (
              <li key={e.title} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{e.title}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {e.inMin !== null ? hm(e.inMin) : "—"} → {e.outMin !== null ? hm(e.outMin) : "—"}
                    {e.day.workMinutes !== null && ` · ${formatDuration(e.day.workMinutes)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={st.variant}>{daySymbol(e.day) || "—"}</Badge>
                  <span className="w-14 text-right text-sm font-semibold tabular-nums">{formatCredit(e.day.credit)}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </RulesSection>

      <RulesSection id="tinh-huong" icon={CircleAlert} title="Khi có tình huống" description="Chạm từng mục để xem cách xử lý">
        <div className="-my-2.5 flex flex-col divide-y">
          {cases.map((c) => (
            <details key={c.q} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <c.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex-1">{c.q}</span>
                <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-3 pl-7 text-sm text-muted-foreground">{c.a}</p>
            </details>
          ))}
        </div>
      </RulesSection>

      <RulesSection id="diem-du-lieu" icon={Gift} title="Điểm thưởng & dữ liệu">
        <ul className="flex flex-col gap-3 text-sm">
          {[
            { icon: Gift, text: "Mỗi ngày làm việc tự chấm vào (có selfie) được mở một hộp quà." },
            { icon: Flame, text: "Đúng giờ 3 ngày liên tiếp → bắt đầu chuỗi 🔥, mỗi ngày được cộng điểm, thêm thưởng mốc. Mỗi tháng có 1 lần ❄️ đóng băng: ngày đầu tiên làm đứt chuỗi trong tháng được tự giữ chuỗi." },
            { icon: Trophy, text: "Chuyên cần tháng theo % ngày đúng giờ: 🥈 ≥ 70%, 🥇 ≥ 80%, 💎 ≥ 90% (được vinh danh) — cộng điểm khi chốt tháng." },
            { icon: Clock, text: `Giờ làm tối đa 8 tiếng/ngày (không tính nghỉ trưa). Dư công khi vào trước ${hm(rules.workStart)} hoặc ra sau ${hm(rules.workEnd)}.` },
            { icon: Camera, text: "Selfie không bắt buộc; có chụp thì chỉ HR xem, tự xoá sau 60 ngày." },
            { icon: Wifi, text: "App chỉ kiểm Wi-Fi văn phòng — không theo dõi vị trí." },
          ].map((r) => (
            <li key={r.text} className="flex gap-2.5">
              <r.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      </RulesSection>
    </div>
  )
}
