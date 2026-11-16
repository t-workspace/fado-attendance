import type { NextConfig } from "next"
import "./lib/env"

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // camera: selfie (FR-022, Phase 2); publickey-credentials-*: Passkey (FR-005, FR-008)
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)",
  },
]

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Nút chỉ báo của Next (chữ N) đè lên avatar / thanh điều hướng trên khung mobile — tắt; lỗi biên dịch / runtime vẫn hiện
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }]
  },
}

export default nextConfig
