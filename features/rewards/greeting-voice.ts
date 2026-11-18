"use client"

/**
 * M12-08 — đọc lời chúc bằng giọng nói sau khi chấm vào / ra (PO 18/11). Dùng giọng tiếng Việt có sẵn trên máy
 * (Web Speech API: iOS "Linh", Android Google TTS, Edge "HoaiMy") — không gửi câu chúc ra dịch vụ ngoài, không tốn phí.
 * Máy không có giọng tiếng Việt → im lặng (giọng tiếng Anh đọc tiếng Việt rất khó nghe). Tắt / bật lưu trên máy này.
 */

const KEY = "fado:greeting-voice"

function synth(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null
}

export function voiceEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off"
  } catch {
    return true
  }
}

export function setVoiceEnabled(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off")
  } catch {
    // trình duyệt chặn lưu trữ — chỉ áp dụng cho lần này
  }
  if (!on) synth()?.cancel()
}

function viVoice(s: SpeechSynthesis): SpeechSynthesisVoice | null {
  const vi = s.getVoices().filter((v) => /^vi([-_]|$)/i.test(v.lang))
  // Ưu tiên giọng tự nhiên (Edge "Online (Natural)", Google) rồi giọng trên máy
  return vi.find((v) => /natural|online|google/i.test(v.name)) ?? vi.find((v) => v.localService) ?? vi[0] ?? null
}

/** Danh sách giọng nạp chậm (Chrome / Android) — chờ `voiceschanged` tối đa 1,5 giây. */
function loadViVoice(s: SpeechSynthesis): Promise<SpeechSynthesisVoice | null> {
  const now = viVoice(s)
  if (now || s.getVoices().length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      s.removeEventListener("voiceschanged", done)
      resolve(viVoice(s))
    }
    const timer = setTimeout(done, 1500)
    s.addEventListener("voiceschanged", done)
  })
}

/** Máy có giọng tiếng Việt không (để hiện / ẩn nút loa). */
export async function canSpeakVietnamese(): Promise<boolean> {
  const s = synth()
  return !!s && !!(await loadViVoice(s))
}

/**
 * iOS Safari chỉ cho phát giọng nói trong thao tác chạm — gọi hàm này ngay lúc bấm "Chấm vào / ra" (trước các bước chờ
 * Wi-Fi, vân tay) để mở khoá; câu chúc phát sau đó vài giây vẫn được.
 */
export function primeVoice() {
  const s = synth()
  if (!s || !voiceEnabled()) return
  try {
    const u = new SpeechSynthesisUtterance(" ")
    u.volume = 0
    s.speak(u)
  } catch {
    // bỏ qua
  }
}

/** Câu chữ → câu đọc: bỏ emoji, đọc ký hiệu thành chữ. */
export function toSpeech(text: string): string {
  return text
    .replace(/\s*🔥\s*/gu, ", chuỗi ")
    .replace(/🎁\s*/gu, "")
    .replace(/\+(\d)/g, "cộng $1")
    .replace(/½/g, "nửa")
    .replace(/\s*·\s*/g, ", ")
    .replace(/\{[^}]*\}/g, "")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, "")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/([,.!?]),/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "")
}

/** Đọc lời chúc (bỏ qua khi đã tắt, máy không hỗ trợ hoặc không có giọng tiếng Việt). */
export async function speakGreeting(text: string, opts: { force?: boolean } = {}) {
  const s = synth()
  if (!s || (!opts.force && !voiceEnabled())) return
  const line = toSpeech(text)
  if (!line) return
  const voice = await loadViVoice(s)
  if (!voice) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(line)
  u.voice = voice
  u.lang = voice.lang
  u.rate = 1
  u.pitch = 1.05
  s.speak(u)
}

export function stopGreeting() {
  synth()?.cancel()
}
