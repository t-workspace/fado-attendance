import path from "node:path"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // "server-only" chặn import từ client; trong test chạy Node thì bỏ qua
      "server-only": path.resolve(__dirname, "tests/helpers/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts", "features/**/*.test.ts"],
    environment: "node",
    setupFiles: ["tests/helpers/setup.ts"],
    // Test có database (chỉ chạy khi có DATABASE_URL) dùng chung database dev — chạy tuần tự
    fileParallelism: false,
    // Database dev ở xa (~0,2 s mỗi truy vấn): test chấm nhiều ngày liên tiếp mất 25–35 s — khớp hạn transaction 120 s trong test
    testTimeout: 120_000,
  },
})
