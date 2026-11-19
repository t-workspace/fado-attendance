"use client"

import { useMemo, useRef, useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { CheckIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { markBoxOpenedToday } from "../actions"
import { markBoxOpened } from "../box-seen"
import { GreetingVoiceToggle } from "./greeting-voice-toggle"
import type { DayRewards } from "../daily"
import { formatPoints, MSG_BOX_MONTH_CAP, MSG_TOTAL_CAP } from "../labels"

gsap.registerPlugin(useGSAP)

type Box = NonNullable<DayRewards["box"]>
type Phase = "idle" | "opening" | "done"

/** Màu ánh sáng khi mở theo loại hộp — hộp đóng thì giống nhau (giữ hồi hộp). */
const TIER_FX: Record<Box["tier"], { glow: string; ray: string; headline: string; bits: string[] }> = {
  COMMON: { glow: "#fdba74", ray: "rgba(253,186,116,.35)", headline: "Mở hộp thành công!", bits: ["#fb923c", "#fde68a", "#fdba74"] },
  GOOD: { glow: "#fcd34d", ray: "rgba(252,211,77,.4)", headline: "Hộp Khá — tuyệt quá!", bits: ["#f97316", "#facc15", "#fde68a", "#fb7185"] },
  RARE: { glow: "#c4b5fd", ray: "rgba(196,181,253,.45)", headline: "Hộp Hiếm ✨ — may mắn ghê!", bits: ["#a78bfa", "#f0abfc", "#fde68a", "#67e8f9"] },
  JACKPOT: { glow: "#fde047", ray: "rgba(253,224,71,.55)", headline: "JACKPOT 🎉", bits: ["#facc15", "#f97316", "#f43f5e", "#22d3ee", "#a3e635", "#c084fc"] },
}

/** Hiệu ứng tối đa ~1,2 giây (STYLE_DESIGN §3.4); chạm lần nữa là tua tới kết quả. */
const PRE_POP = 0.46

/**
 * SCR-003 — popup mở hộp quà sau biên nhận chấm vào (FR-014). Hộp rung chờ → chạm: nén, lắc, nắp bật, chớp sáng, tia
 * sáng, hạt bay, số điểm đếm lên. (x) đóng bất cứ lúc nào — điểm đã cộng vào ví lúc chấm vào, mở lại được ở trang chủ.
 * `prefers-reduced-motion`: không animation, chạm là hiện kết quả.
 */
export function GiftBoxOverlay({
  box,
  boxKey,
  intro,
  open,
  onClose,
}: {
  box: Box
  boxKey: string
  /** Ngay sau khi chấm vào: giờ chấm + lời chúc ở đầu popup (thay biên nhận) */
  /** `note` — cảnh báo đi muộn / vào quá muộn (M12-03) */
  /** `spoken` — câu đọc thành tiếng (M12-08); có thì hiện nút loa cạnh lời chúc */
  intro?: { time: string; greeting: string; note?: string | null; spoken?: string }
  open: boolean
  onClose: () => void
}) {
  const [phase, setPhase] = useState<Phase>("idle")
  // Popup gắn vào trang qua portal sau lần render đầu → chỉ chạy GSAP khi đã có phần tử (tránh "Invalid scope")
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const boxBtn = useRef<HTMLButtonElement>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const idle = useRef<gsap.core.Timeline | null>(null)
  const openTl = useRef<gsap.core.Timeline | null>(null)
  const fx = TIER_FX[box.tier]
  const jackpot = box.tier === "JACKPOT"
  // Điểm thực vào ví (đã cộng lúc chấm vào — BR-011 PO đổi 13/11); hộp cũ còn Treo thì hiện số đã quay
  const shown = box.status === "CREDITED" ? box.credited : box.points
  // Số điểm đã hiện to ở giữa → bỏ đuôi "🎁 +N điểm" hệ thống tự thêm vào lời chúc (Telegram / biên nhận vẫn giữ)
  const greeting = intro?.greeting.replace(/\s*(·\s*)?🎁\s*\+[\d.,]+\s*điểm\s*$/u, "").trim()

  const bits = useMemo(() => {
    const n = jackpot ? 32 : 18
    return Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.17
      const dist = (jackpot ? 150 : 115) + ((i * 37) % 60)
      return {
        i,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist) - 20,
        rot: ((i * 73) % 360) - 180,
        color: fx.bits[i % fx.bits.length]!,
        shape: jackpot ? (i % 2 ? "rect" : "dot") : i % 3 === 0 ? "star" : "dot",
      }
    })
  }, [jackpot, fx.bits])

  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

  // Hộp rung nhẹ + nhún trong lúc chờ mở
  useGSAP(
    () => {
      if (!stage || !open || phase !== "idle" || reduced()) return
      idle.current = gsap
        .timeline({ repeat: -1, repeatDelay: 0.7 })
        .to("[data-gift]", { y: -10, duration: 0.18, ease: "power2.out" })
        .to("[data-gift]", { y: 0, duration: 0.22, ease: "bounce.out" })
        .to("[data-gift]", { keyframes: { rotation: [-7, 6, -4, 3, 0] }, duration: 0.45, ease: "none" }, "<")
    },
    { scope: stage ?? undefined, dependencies: [stage, open, phase], revertOnUpdate: true },
  )

  const { contextSafe } = useGSAP({ scope: stage ?? undefined, dependencies: [stage] })

  // contextSafe gọi lúc chạm (không lúc render) — tween tạo ra được dọn khi popup đóng
  const reveal = () => contextSafe(runReveal)()

  function runReveal() {
    if (phase === "opening") return openTl.current?.progress(1) // chạm lần nữa → tua tới kết quả
    if (phase !== "idle") return
    idle.current?.kill()
    markBoxOpened(boxKey)
    void markBoxOpenedToday() // ghi ở server: mở một lần mỗi ngày, mọi thiết bị
    setPhase("opening")
    const setCount = (v: number) => {
      if (counter.current) counter.current.textContent = `+${formatPoints(Math.round(v))}`
    }
    if (reduced()) {
      gsap.set("[data-gift]", { opacity: 0 })
      gsap.set(["[data-result]", "[data-after]", "[data-rays]"], { opacity: 1, scale: 1, y: 0 })
      setCount(shown)
      setPhase("done")
      return
    }
    const n = { v: 0 }
    openTl.current = gsap
      .timeline({ onComplete: () => setPhase("done") })
      // Nén lấy đà + lắc mạnh
      .to("[data-gift]", { scaleX: 1.14, scaleY: 0.84, rotation: 0, y: 0, duration: 0.16, ease: "power2.in", transformOrigin: "50% 100%" })
      .to("[data-gift]", { keyframes: { x: [-7, 7, -6, 6, -3, 0] }, duration: 0.2, ease: "none" })
      .to("[data-gift]", { scaleX: 0.94, scaleY: 1.1, duration: 0.1, ease: "power2.out" })
      .addLabel("pop", PRE_POP)
      // Nắp bật lên, thân hộp chìm xuống
      .to("[data-lid]", { y: -170, x: 46, rotation: 38, opacity: 0, duration: 0.5, ease: "power2.out", transformOrigin: "50% 100%" }, "pop")
      .to("[data-body]", { y: 36, scale: 0.82, opacity: 0, duration: 0.38, ease: "power1.in", transformOrigin: "50% 100%" }, "pop+=0.12")
      // Chớp sáng + tia sáng xoay
      .fromTo("[data-glow]", { scale: 0.2, opacity: 0 }, { scale: 2.4, opacity: 1, duration: 0.22, ease: "power2.out" }, "pop")
      .to("[data-glow]", { opacity: 0.4, scale: 1.8, duration: 0.45, ease: "power1.out" }, "pop+=0.22")
      .fromTo("[data-rays]", { opacity: 0, scale: 0.5, rotation: -20 }, { opacity: 1, scale: 1, rotation: 25, duration: 0.7, ease: "power2.out" }, "pop")
      // Hạt / pháo giấy bay ra
      .fromTo(
        "[data-bit]",
        { x: 0, y: 0, scale: 0.3, opacity: 1, rotation: 0 },
        {
          x: (i) => bits[i]!.dx,
          y: (i) => bits[i]!.dy + (jackpot ? 60 : 30),
          rotation: (i) => bits[i]!.rot,
          scale: 1,
          opacity: 0,
          duration: 0.75,
          ease: "power3.out",
          stagger: 0.006,
        },
        "pop",
      )
      // Số điểm bật ra + đếm lên
      .fromTo("[data-result]", { scale: 0.25, opacity: 0, y: 10 }, { scale: 1, opacity: 1, y: 0, duration: 0.42, ease: "back.out(2.4)" }, "pop+=0.08")
      .to(n, { v: shown, duration: 0.5, ease: "power1.out", onUpdate: () => setCount(n.v) }, "pop+=0.08")
      .fromTo("[data-after]", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.26, ease: "power2.out" }, "pop+=0.4")
  }

  const close = () => {
    openTl.current?.progress(1)
    onClose()
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          initialFocus={boxBtn}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-4 text-white outline-none transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0"
        >
          <Dialog.Close
            aria-label="Đóng"
            className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 flex size-11 items-center justify-center rounded-full bg-white/10 text-white outline-none hover:bg-white/20 focus-visible:ring-3 focus-visible:ring-white/50"
          >
            <XIcon className="size-5" aria-hidden />
          </Dialog.Close>

          <div ref={setStage} className="flex w-full max-w-[420px] flex-col items-center gap-5 text-center">
            {intro && (
              <div className="flex flex-col items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/25 px-3 py-1 text-sm font-semibold text-white">
                  <CheckIcon className="size-4" aria-hidden /> Đã chấm vào {intro.time}
                </span>
                {greeting && (
                  <div className="flex items-center justify-center gap-0.5">
                    <p className="line-clamp-2 max-w-xs text-sm text-white/70">{greeting}</p>
                    {intro.spoken && <GreetingVoiceToggle text={intro.spoken} className="-my-2 text-white/70 hover:bg-white/10" />}
                  </div>
                )}
                {intro.note && <p className="rounded-full bg-warning/25 px-3 py-1 text-xs font-medium text-white">{intro.note}</p>}
              </div>
            )}
            <div className="min-h-16">
              <Dialog.Title className="text-2xl font-extrabold tracking-tight">
                {phase === "idle" ? "Bạn có một hộp quà 🎁" : phase === "done" ? fx.headline : " "}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-white/70">
                {phase === "idle" ? "Chạm vào hộp để mở" : " "}
              </Dialog.Description>
            </div>

            {/* Sân khấu: tia sáng, chớp sáng, hạt, hộp, số điểm */}
            <div className="relative flex size-72 items-center justify-center" onClick={phase === "opening" ? reveal : undefined}>
              <div
                data-rays
                aria-hidden
                className="pointer-events-none absolute -inset-16 rounded-full opacity-0"
                style={{
                  background: `repeating-conic-gradient(from 0deg, ${fx.ray} 0deg 9deg, transparent 9deg 24deg)`,
                  maskImage: "radial-gradient(circle, black 30%, transparent 70%)",
                  WebkitMaskImage: "radial-gradient(circle, black 30%, transparent 70%)",
                }}
              />
              <div
                data-glow
                aria-hidden
                className="pointer-events-none absolute size-40 rounded-full opacity-0 blur-2xl"
                style={{ background: `radial-gradient(circle, white 0%, ${fx.glow} 45%, transparent 70%)` }}
              />
              <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
                {bits.map((b) => (
                  <span
                    key={b.i}
                    data-bit
                    className="absolute opacity-0"
                    style={
                      b.shape === "star"
                        ? { color: b.color, fontSize: 18, lineHeight: 1 }
                        : { background: b.color, width: b.shape === "rect" ? 8 : 9, height: b.shape === "rect" ? 14 : 9, borderRadius: b.shape === "rect" ? 2 : 999 }
                    }
                  >
                    {b.shape === "star" ? "✦" : null}
                  </span>
                ))}
              </div>

              <button
                ref={boxBtn}
                type="button"
                onClick={reveal}
                disabled={phase === "done"}
                aria-label={phase === "idle" ? "Mở hộp quà" : "Bỏ qua hiệu ứng"}
                className="relative rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-white/40 disabled:pointer-events-none"
              >
                <GiftSvg />
              </button>

              <div data-result aria-live="polite" className="pointer-events-none absolute flex flex-col items-center opacity-0">
                <span
                  ref={counter}
                  className="text-7xl leading-none font-black tracking-tight tabular-nums drop-shadow-[0_4px_24px_rgba(249,115,22,.6)]"
                  style={{ color: jackpot ? "#fde047" : "#fdba74" }}
                >
                  {phase === "done" ? `+${formatPoints(shown)}` : "+0"}
                </span>
                <span className="mt-1 text-lg font-bold">điểm</span>
              </div>
            </div>

            {/* Tên hộp đã ở tiêu đề → ở đây chỉ còn một dòng trạng thái ví + nút */}
            <div data-after className="flex min-h-24 w-full flex-col items-center gap-2 opacity-0">
              <p className="text-sm text-white/70">{box.status === "CREDITED" ? "Đã vào ví ✓" : "Vào ví khi bạn chấm ra hôm nay"}</p>
              {box.monthCapped && <p className="text-sm font-medium text-white/90">{MSG_BOX_MONTH_CAP}</p>}
              {box.totalCapped && <p className="text-sm font-medium text-white/90">{MSG_TOTAL_CAP} — phần vượt không được cộng</p>}
              <Button size="lg" className="mt-2 h-12 w-full max-w-xs rounded-xl text-base" onClick={close} disabled={phase !== "done"}>
                Tuyệt! 🎉
              </Button>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Hộp quà vẽ bằng SVG: thân + ruy băng dọc, nắp + nơ (tách nhóm để nắp bật riêng). */
function GiftSvg() {
  return (
    <svg data-gift viewBox="0 0 200 200" className="size-48 drop-shadow-[0_18px_30px_rgba(0,0,0,.45)]" aria-hidden>
      <defs>
        <linearGradient id="gift-body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="gift-lid" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fdba74" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <g data-body>
        <ellipse cx="100" cy="188" rx="62" ry="7" fill="rgba(0,0,0,.35)" />
        <rect x="38" y="92" width="124" height="92" rx="10" fill="url(#gift-body)" />
        <rect x="88" y="92" width="24" height="92" fill="#fde68a" />
        <rect x="38" y="92" width="124" height="10" fill="rgba(0,0,0,.12)" />
      </g>
      <g data-lid>
        <path d="M100 60 C 78 30, 50 38, 62 56 C 70 66, 92 62, 100 60 Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
        <path d="M100 60 C 122 30, 150 38, 138 56 C 130 66, 108 62, 100 60 Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
        <rect x="30" y="60" width="140" height="36" rx="9" fill="url(#gift-lid)" />
        <rect x="86" y="60" width="28" height="36" fill="#fef3c7" />
        <circle cx="100" cy="60" r="8" fill="#f59e0b" />
      </g>
    </svg>
  )
}
