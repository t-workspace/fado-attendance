import "dotenv/config"
import { defineConfig } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Seed gọi engine của app (mở hộp điểm, tính công) — các module "server-only" cần điều kiện react-server
    seed: "node --conditions=react-server --import tsx prisma/seed.ts",
  },
  datasource: {
    // CLI (migrate/studio) cần kết nối trực tiếp: Neon pooler (PgBouncer transaction mode) không giữ advisory lock
    // của migrate. Không có DIRECT_URL (Production — Postgres trên Coolify) thì dùng DATABASE_URL.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
})
