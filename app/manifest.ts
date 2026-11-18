import type { MetadataRoute } from "next"

/**
 * FR-003 — M16-01 (AC-005): cài lên màn hình chính, mở toàn màn hình vào thẳng SCR-002 Chấm công.
 * Icon sinh bằng `node scripts/gen-pwa-icons.mjs` (nền --primary).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Fado Chấm công",
    short_name: "Chấm công",
    description: "Chấm công bằng vân tay/FaceID trên Wi-Fi văn phòng, kèm lời chúc, điểm thưởng và chuỗi đúng giờ.",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
