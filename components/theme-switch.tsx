"use client"

import { useSyncExternalStore } from "react"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"

const OPTIONS = [
  { value: "system", label: "Theo máy" },
  { value: "light", label: "Sáng" },
  { value: "dark", label: "Tối" },
]

const noop = () => () => {}

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme()
  // false khi render ở server, true ở trình duyệt — tránh lệch giao diện lúc hydrate
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  return (
    <div role="group" aria-label="Giao diện" className="flex rounded-lg border p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => setTheme(o.value)}
          aria-pressed={mounted && theme === o.value}
          className={cn(
            "rounded-md px-2.5 py-1 text-sm",
            mounted && theme === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
