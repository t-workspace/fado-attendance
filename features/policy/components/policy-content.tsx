import type { ReactNode } from "react"

/**
 * Hiển thị nội quy dạng Markdown đơn giản: `#`/`##`/`###` tiêu đề, `-`/`*` danh sách, `1.` danh sách số, `**đậm**`,
 * dòng trống tách đoạn. Chỉ tạo phần tử React từ chữ — không bao giờ chèn HTML từ nội dung (an toàn với mọi ký tự).
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  )
}

type Block = { type: "h1" | "h2" | "h3" | "p"; text: string } | { type: "ul" | "ol"; items: string[] }

export function parsePolicy(md: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") })
    para = []
  }
  for (const raw of md.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim()
    const h = /^(#{1,3})\s+(.+)$/.exec(line)
    const ul = /^[-*]\s+(.+)$/.exec(line)
    const ol = /^\d+[.)]\s+(.+)$/.exec(line)
    if (!line) {
      flush()
    } else if (h) {
      flush()
      blocks.push({ type: (["h1", "h2", "h3"] as const)[h[1]!.length - 1]!, text: h[2]! })
    } else if (ul || ol) {
      flush()
      const type = ul ? "ul" : "ol"
      const last = blocks.at(-1)
      if (last && last.type === type) last.items.push((ul ?? ol)![1]!)
      else blocks.push({ type, items: [(ul ?? ol)![1]!] })
    } else {
      para.push(line)
    }
  }
  flush()
  return blocks
}

export function PolicyContent({ contentMd }: { contentMd: string }) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
      {parsePolicy(contentMd).map((b, i) => {
        switch (b.type) {
          case "h1":
            return <h2 key={i} className="pt-1 text-xl font-bold tracking-tight">{inline(b.text)}</h2>
          case "h2":
            return <h3 key={i} className="pt-1 text-lg font-semibold">{inline(b.text)}</h3>
          case "h3":
            return <h4 key={i} className="font-semibold">{inline(b.text)}</h4>
          case "ul":
            return (
              <ul key={i} className="flex list-disc flex-col gap-1 pl-5">
                {b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}
              </ul>
            )
          case "ol":
            return (
              <ol key={i} className="flex list-decimal flex-col gap-1 pl-5">
                {b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}
              </ol>
            )
          default:
            return <p key={i}>{inline(b.text)}</p>
        }
      })}
    </div>
  )
}
