import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient, type Role } from "../lib/generated/prisma/client"

/**
 * Dữ liệu thử cho môi trường dev: một người dùng cho mỗi vai trò (chạy lại được nhiều lần).
 * Đây là tài khoản giả ("dev:*"), dùng với đăng nhập thử /login khi DEV_LOGIN=1.
 * Tài khoản Fado SSO thật nhận vai trò qua ADMIN_EMAILS / HR_EMAILS / SOLACE_EMAILS trong .env.
 */
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

const users: { key: string; email: string; fullName: string; roles: Role[]; noSuitableDevice?: boolean }[] = [
  { key: "employee", email: "nhanvien.thu@example.test", fullName: "Nhân viên Thử", roles: [] },
  { key: "employee2", email: "khongmay.thu@example.test", fullName: "Nhân viên Không có máy", roles: [], noSuitableDevice: true },
  { key: "hr", email: "hr.thu@example.test", fullName: "HR Thử", roles: ["HR"] },
  { key: "admin", email: "admin.thu@example.test", fullName: "Admin Thử", roles: ["ADMIN"] },
  { key: "solace", email: "quay.thu@example.test", fullName: "Quầy Solace Thử", roles: ["SOLACE_STAFF"] },
]

async function main() {
  for (const u of users) {
    const user = await db.user.upsert({
      where: { ssoSubject: `dev:${u.key}` },
      update: { fullName: u.fullName, noSuitableDevice: u.noSuitableDevice ?? false },
      create: { ssoSubject: `dev:${u.key}`, email: u.email, fullName: u.fullName, noSuitableDevice: u.noSuitableDevice ?? false },
    })
    for (const role of u.roles) {
      await db.userRole.upsert({
        where: { userId_role: { userId: user.id, role } },
        update: {},
        create: { userId: user.id, role },
      })
    }
  }
  console.log(`Seed xong: ${users.length} người dùng thử`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
