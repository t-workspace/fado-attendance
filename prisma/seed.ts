import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient, type Role } from "../lib/generated/prisma/client"

/**
 * Dữ liệu thử cho môi trường dev (chạy lại được nhiều lần). Tài khoản giả ("dev:*"), dùng với đăng nhập thử /login khi DEV_LOGIN=1.
 * Tài khoản Fado SSO thật nhận vai trò qua ADMIN_EMAILS / HR_EMAILS / SOLACE_EMAILS trong .env.
 *
 * Vai trò (quyền — Admin gán) ≠ vị trí (chức danh) ≠ manager (người duyệt đơn). "Quản lý Thử" không có vai trò nào, quyền duyệt đơn
 * đến từ việc có người báo cáo. "BOD Thử" được HR đánh dấu Miễn chấm công (ADR-016 sửa 18/11/2026 — không còn đi theo vai trò).
 * "Nhân viên Mới" chưa onboarding để thử SCR-024.
 */
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

type SeedUser = {
  key: string; email: string; fullName: string; roles: Role[]; position?: string; manager?: string; department?: string; onboarded?: boolean
  /** Miễn chấm công (HR bật ở SCR-024) */
  exempt?: boolean
}
const users: SeedUser[] = [
  { key: "bod", email: "bod.thu@example.test", fullName: "BOD Thử", roles: ["BOD"], position: "Quản lý", department: "Ban giám đốc", exempt: true },
  { key: "manager", email: "quanly.thu@example.test", fullName: "Quản lý Thử", roles: [], position: "Quản lý", manager: "bod", department: "Vận hành" },
  { key: "employee", email: "nhanvien.thu@example.test", fullName: "Nhân viên Thử", roles: [], position: "Nhân viên", manager: "manager", department: "Vận hành" },
  { key: "employee2", email: "khongmay.thu@example.test", fullName: "Nhân viên Thử 2", roles: [], position: "Nhân viên", manager: "manager", department: "Vận hành" },
  { key: "hr", email: "hr.thu@example.test", fullName: "HR Thử", roles: ["HR"], position: "Nhân viên", manager: "manager", department: "Vận hành" },
  { key: "admin", email: "admin.thu@example.test", fullName: "Admin Thử", roles: ["ADMIN"], position: "Quản lý", manager: "bod", department: "Ban giám đốc" },
  { key: "solace", email: "quay.thu@example.test", fullName: "Quản lý Solace Thử", roles: ["SOLACE_MANAGER"], position: "Nhân viên", manager: "manager", department: "Vận hành" },
  { key: "newbie", email: "moi.thu@example.test", fullName: "Nhân viên Mới", roles: [], onboarded: false },
]

async function main() {
  const company = (await db.company.findFirst({ orderBy: { createdAt: "asc" } })) ?? (await db.company.create({ data: { name: "Fado" } }))
  const department = async (name: string) =>
    (await db.department.findUnique({ where: { companyId_name: { companyId: company.id, name } } })) ??
    (await db.department.create({ data: { companyId: company.id, name } }))

  const ids = new Map<string, string>()
  for (const u of users) {
    const position = u.position ? await db.position.findUnique({ where: { name: u.position } }) : null
    const dept = u.department ? await department(u.department) : null
    const onboarded = u.onboarded !== false
    const profile = {
      fullName: u.fullName,
      companyId: onboarded ? company.id : null,
      departmentId: dept?.id ?? null,
      positionId: position?.id ?? null,
      managerId: u.manager ? (ids.get(u.manager) ?? null) : null,
      onboardedAt: onboarded ? new Date() : null,
      attendanceExempt: !!u.exempt,
    }
    const user = await db.user.upsert({
      where: { ssoSubject: `dev:${u.key}` },
      update: { ...profile, onboardedAt: onboarded ? undefined : null },
      create: { ssoSubject: `dev:${u.key}`, email: u.email, ...profile },
    })
    // Giữ mốc onboarding cũ nếu đã có; bổ sung khi chưa có
    if (onboarded && !user.onboardedAt) await db.user.update({ where: { id: user.id }, data: { onboardedAt: new Date() } })
    ids.set(u.key, user.id)
    // Vai trò đúng như danh sách (gỡ vai trò thừa — VD BOD của bản seed cũ)
    await db.userRole.deleteMany({ where: { userId: user.id, role: { notIn: u.roles } } })
    for (const role of u.roles) {
      await db.userRole.upsert({ where: { userId_role: { userId: user.id, role } }, update: {}, create: { userId: user.id, role } })
    }
  }
  // Trưởng phòng — gợi ý manager khi onboarding
  await db.department.updateMany({ where: { companyId: company.id, name: "Vận hành" }, data: { headId: ids.get("manager")! } })
  await db.department.updateMany({ where: { companyId: company.id, name: "Ban giám đốc" }, data: { headId: ids.get("bod")! } })
  console.log(`Seed xong: ${users.length} người dùng thử, công ty "${company.name}"`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
