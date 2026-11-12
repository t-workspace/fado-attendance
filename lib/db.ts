import "server-only"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/lib/generated/prisma/client"

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
  return new PrismaClient({ adapter })
}

// Dev: sau `prisma generate` (bảng mới), module client được nạp lại → lớp PrismaClient mới; client cũ trong globalThis
// không biết bảng mới nên bỏ đi, tạo client mới (khỏi phải khởi động lại `pnpm dev`).
const cached = globalForPrisma.prisma
if (cached && !(cached instanceof PrismaClient)) void (cached as { $disconnect?: () => Promise<void> }).$disconnect?.().catch(() => {})
export const db = cached instanceof PrismaClient ? cached : createClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db
