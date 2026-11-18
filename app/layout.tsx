import type { Metadata, Viewport } from "next"
import { Inter, Geist_Mono } from "next/font/google"
import { OfflineBanner, ServiceWorkerRegister } from "@/components/pwa"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const fontSans = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-sans",
  display: "swap",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

export const metadata: Metadata = {
  title: { default: "Fado Chấm công", template: "%s · Fado Chấm công" },
  description: "Chấm công bằng vân tay/FaceID trên Wi-Fi văn phòng, kèm lời chúc, điểm thưởng và chuỗi đúng giờ.",
  applicationName: "Fado Chấm công",
  // FR-003 — AC-005: iPhone "Thêm vào MH chính" mở toàn màn hình (manifest ở app/manifest.ts)
  appleWebApp: { capable: true, title: "Chấm công", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <OfflineBanner />
          {children}
          <ServiceWorkerRegister />
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
