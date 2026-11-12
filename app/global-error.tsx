"use client"

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="vi">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 16 }}>
          <h1 style={{ fontSize: 20 }}>Có lỗi, vui lòng thử lại</h1>
          <button onClick={reset} style={{ marginTop: 12, padding: "8px 16px" }}>
            Thử lại
          </button>
        </div>
      </body>
    </html>
  )
}
