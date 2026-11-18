/**
 * Dữ liệu demo (Phase demo — M15-08, PO 18/11/2026). Chạy lại được nhiều lần (upsert theo email / tên; ngày công đã có thì bỏ qua).
 *
 *   pnpm db:seed                      tổ chức, tài khoản, phân công, vai trò, nội quy, ngày công 28/10 → hôm nay
 *   pnpm db:seed --reset-passwords    đặt lại mật khẩu mọi tài khoản demo về SEED_DEFAULT_PASSWORD
 *
 * Mật khẩu ban đầu lấy từ biến môi trường SEED_DEFAULT_PASSWORD (.env — không ghi vào code / docs).
 * Mô hình (ADR-020): Fado Group là công ty mẹ của Micafi, Woka, Proship; một nhân viên nhiều phân công (công ty × phòng ban / bộ phận
 * × vị trí × quản lý trực tiếp). BOD và người được HR đánh dấu miễn chấm công không có ngày công.
 * Ngày công đi qua đúng engine của app (mở hộp điểm `openBox`, dư công / chuỗi `settleDay`) như khi nhân viên chấm thật; điểm bắt đầu
 * từ 01/11/2026 (quy tắc điểm v1 hiệu lực từ ngày này). Thiết bị trong dữ liệu mẫu ở trạng thái "Đã thu hồi" — người dùng thử đăng ký
 * điện thoại thật rồi HR duyệt. Hôm nay: người đi làm đã chấm vào (chưa chấm ra); Nguyễn Minh Thuận để trống để demo chấm công.
 */
import "dotenv/config"
import { randomBytes } from "node:crypto"
import { calendarMap } from "@/features/attendance/calendar"
import { minuteOfDay } from "@/features/attendance/engine/work-minutes"
import { addDays, isWorkday } from "@/features/attendance/engine/workday"
import { rulesFor } from "@/features/attendance/work-rules"
import { submitRequest } from "@/features/requests/requests"
import { openBox, settleDay } from "@/features/rewards/daily"
import { db } from "@/lib/db"
import { env } from "@/lib/env"
import type { EmploymentType } from "@/lib/generated/prisma/client"
import { hashPassword, passwordError } from "@/lib/password"
import { localDate } from "@/lib/time"
import { lockUser, withTransaction, type Tx } from "@/lib/transaction"

const TZ = env.APP_TIMEZONE
const FROM = "2026-10-28" // đầu kỳ công 28 → 27
const POINTS_FROM = "2026-11-01" // quy tắc điểm v1 hiệu lực
const DEMO_TODAY_BLANK = "thuannm@fadogroup.com.au" // để trống hôm nay — demo chấm công
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`)
const at = (ymd: string, minute: number) => new Date(`${ymd}T${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}:${String(minute % 7 * 8).padStart(2, "0")}+07:00`)

/** Số giả ngẫu nhiên ổn định theo khoá (chạy lại ra cùng giờ chấm). */
function rnd(key: string) {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 10_000) / 10_000
}
const between = (key: string, lo: number, hi: number) => lo + Math.floor(rnd(key) * (hi - lo + 1))

// ===== Tổ chức =====
const PARENT = "Fado Group"
const COMPANIES = [PARENT, "Micafi", "Woka", "Proship"]
/** [công ty, phòng ban, phòng ban cha | null] */
const DEPARTMENTS: [string, string, string | null][] = [
  [PARENT, "Ban Giám đốc", null],
  [PARENT, "Phòng Quản lý Nhân sự", null],
  [PARENT, "Solace", "Phòng Quản lý Nhân sự"],
  [PARENT, "Phòng R&D", null],
  ["Woka", "Ban Giám đốc", null],
  ["Woka", "Phòng Công Nghệ", null],
  ["Woka", "AI Automation", "Phòng Công Nghệ"],
  ["Woka", "Phát triển sản phẩm", "Phòng Công Nghệ"],
  ["Micafi", "Ban Giám đốc", null],
  ["Micafi", "Phòng Kinh doanh", null],
  ["Proship", "Ban Giám đốc", null],
  ["Proship", "Phòng Vận hành", null],
]
const POSITIONS = [
  "Giám đốc", "Phó Giám đốc", "Giám đốc Phát triển Công nghệ", "Thành viên Ban Giám đốc", "Trưởng phòng Nhân sự", "Trưởng Bộ phận R&D",
  "AI Engineer", "AI Automation", "Business Analyst (BA)", "Software Developer", "Tester & QC", "IT Support", "Nhân viên Solace",
]
const LOCATION = { name: "FADO Building", address: "161/1–3 Cộng Hoà, P.Bảy Hiền, TP.HCM" }

type Assign = {
  company: string; department: string; position: string; manager?: string; primary?: boolean; type?: EmploymentType; start?: string
}
type Person = { email: string; fullName: string; code: string; roles: string[]; exempt?: boolean; assignments: Assign[]; headOf?: [string, string][] }

const M = (local: string) => `${local}@fadogroup.com.au`
const PEOPLE: Person[] = [
  // BOD
  {
    email: M("giauttn"), fullName: "Triệu Giàu", code: "FD.012", roles: ["BOD", "HR"],
    assignments: [
      { company: PARENT, department: "Ban Giám đốc", position: "Phó Giám đốc", primary: true, start: "2019-03-01" },
      { company: PARENT, department: "Phòng Quản lý Nhân sự", position: "Trưởng phòng Nhân sự", start: "2019-03-01" },
    ],
    headOf: [[PARENT, "Ban Giám đốc"], [PARENT, "Phòng Quản lý Nhân sự"]],
  },
  {
    email: M("tringuyen"), fullName: "Nguyễn Minh Trí", code: "FD.025", roles: ["BOD"],
    assignments: [
      { company: "Woka", department: "Ban Giám đốc", position: "Giám đốc", primary: true, start: "2021-06-01" },
      { company: PARENT, department: "Ban Giám đốc", position: "Thành viên Ban Giám đốc", start: "2021-06-01" },
    ],
    headOf: [["Woka", "Ban Giám đốc"], ["Woka", "Phát triển sản phẩm"]],
  },
  {
    email: M("nghialh"), fullName: "Lâm Hiếu Nghĩa", code: "FD.067", roles: ["BOD"],
    assignments: [{ company: "Woka", department: "Phòng Công Nghệ", position: "Giám đốc Phát triển Công nghệ", manager: M("tringuyen"), primary: true, start: "2022-02-14" }],
    headOf: [["Woka", "Phòng Công Nghệ"], ["Woka", "AI Automation"]],
  },
  // Fado Group
  {
    email: M("namtp"), fullName: "Trà Phương Nam", code: "FD.233", roles: ["HR", "ADMIN"],
    assignments: [
      { company: PARENT, department: "Phòng Quản lý Nhân sự", position: "IT Support", manager: M("giauttn"), primary: true, start: "2023-04-03" },
      { company: "Proship", department: "Phòng Vận hành", position: "IT Support", manager: M("giauttn"), type: "PART_TIME", start: "2024-08-01" },
    ],
    headOf: [[PARENT, "Solace"]],
  },
  {
    email: M("liemtk"), fullName: "Trần Khánh Liêm", code: "FD.501", roles: [],
    assignments: [{ company: PARENT, department: "Phòng Quản lý Nhân sự", position: "AI Automation", manager: M("namtp"), primary: true, start: "2025-01-06" }],
  },
  {
    email: M("datpv"), fullName: "Phạm Văn Đạt", code: "FD.158", roles: [],
    assignments: [{ company: PARENT, department: "Phòng R&D", position: "Trưởng Bộ phận R&D", manager: M("giauttn"), primary: true, start: "2022-09-12" }],
    headOf: [[PARENT, "Phòng R&D"]],
  },
  {
    email: M("adminnguyen"), fullName: "Nguyễn Admin", code: "FD.900", roles: ["ADMIN"], exempt: true,
    assignments: [{ company: PARENT, department: "Phòng Quản lý Nhân sự", position: "AI Engineer", manager: M("namtp"), primary: true, start: "2025-06-02" }],
  },
  {
    email: M("nhanviensolace"), fullName: "Nhân Viên Solace", code: "FD.610", roles: ["SOLACE_STAFF"],
    assignments: [{ company: PARENT, department: "Solace", position: "Nhân viên Solace", manager: M("namtp"), primary: true, start: "2025-03-17" }],
  },
  // Woka — Phòng Công Nghệ › AI Automation (quản lý: Lâm Hiếu Nghĩa)
  {
    email: M("thuannm"), fullName: "Nguyễn Minh Thuận", code: "FD.488", roles: [],
    assignments: [{ company: "Woka", department: "AI Automation", position: "AI Engineer", manager: M("nghialh"), primary: true, start: "2024-12-24" }],
  },
  {
    email: M("trietlm"), fullName: "Lê Minh Triết", code: "FD.489", roles: [],
    assignments: [{ company: "Woka", department: "AI Automation", position: "AI Engineer", manager: M("nghialh"), primary: true, start: "2024-12-24" }],
  },
  {
    email: M("ducpht"), fullName: "Phan Huỳnh Toàn Đức", code: "FD.490", roles: [],
    assignments: [{ company: "Woka", department: "AI Automation", position: "AI Engineer", manager: M("nghialh"), primary: true, start: "2025-02-10" }],
  },
  {
    email: M("nhihl"), fullName: "Lan Nhi", code: "FD.512", roles: [],
    assignments: [{ company: "Woka", department: "AI Automation", position: "Tester & QC", manager: M("nghialh"), primary: true, start: "2025-04-01" }],
  },
  // Woka — Phòng Công Nghệ › Phát triển sản phẩm (quản lý: Nguyễn Minh Trí)
  {
    email: M("thynta"), fullName: "Nguyễn Thy", code: "FD.520", roles: [],
    assignments: [{ company: "Woka", department: "Phát triển sản phẩm", position: "Business Analyst (BA)", manager: M("tringuyen"), primary: true, start: "2025-05-05" }],
  },
  {
    email: M("phuvv"), fullName: "Võ Phú", code: "FD.531", roles: [],
    assignments: [{ company: "Woka", department: "Phát triển sản phẩm", position: "Software Developer", manager: M("tringuyen"), primary: true, start: "2024-07-15" }],
  },
  {
    email: M("tailhp"), fullName: "Lê Tài", code: "FD.532", roles: [],
    assignments: [{ company: "Woka", department: "Phát triển sản phẩm", position: "Software Developer", manager: M("tringuyen"), primary: true, start: "2024-10-01" }],
  },
  {
    email: M("tiennd"), fullName: "Nguyễn Tiến", code: "FD.533", roles: [],
    assignments: [{ company: "Woka", department: "Phát triển sản phẩm", position: "Software Developer", manager: M("tringuyen"), primary: true, start: "2025-08-18", type: "PROBATION" }],
  },
]

const POLICY_MD = `# Nội quy chấm công Fado

- Chấm công bằng điện thoại đã đăng ký (vân tay / FaceID), khi kết nối Wi-Fi văn phòng.
- Mỗi ngày một lần chấm vào, một lần chấm ra. Quên chấm hoặc chấm nhầm: tạo đơn bù công, quản lý trực tiếp duyệt.
- Nghỉ phép, làm việc tại nhà, công tác, làm ngày nghỉ: tạo đơn trước, quản lý trực tiếp duyệt. Kỳ công từ ngày 28 đến ngày 27, chốt ngày 27.
- Không nhờ người khác chấm hộ. Thiết bị mới cần HR duyệt.

# Điều khoản dữ liệu

- Ảnh selfie lúc chấm công chỉ HR xem để đối chiếu và tự xoá sau 60 ngày.
- Điểm thưởng chỉ dùng đổi quà tại quầy Solace, không quy đổi thành tiền.`

async function seedOrganization() {
  // Công ty mặc định cũ "Fado" (migration onboarding) → đổi tên thành công ty mẹ
  const legacy = await db.company.findUnique({ where: { name: "Fado" } })
  if (legacy && !(await db.company.findUnique({ where: { name: PARENT } }))) await db.company.update({ where: { id: legacy.id }, data: { name: PARENT } })
  const companies = new Map<string, string>()
  for (const name of COMPANIES) {
    const c = await db.company.upsert({ where: { name }, update: {}, create: { name } })
    companies.set(name, c.id)
  }
  for (const name of COMPANIES.filter((n) => n !== PARENT)) await db.company.update({ where: { name }, data: { parentId: companies.get(PARENT)! } })

  const departments = new Map<string, string>()
  for (const [company, name, parent] of DEPARTMENTS) {
    const companyId = companies.get(company)!
    const parentId = parent ? departments.get(`${company}|${parent}`)! : null
    const d = await db.department.upsert({
      where: { companyId_name: { companyId, name } }, update: { parentId }, create: { companyId, name, parentId },
    })
    departments.set(`${company}|${name}`, d.id)
  }
  const positions = new Map<string, string>()
  const max = (await db.position.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0
  for (const [i, name] of POSITIONS.entries()) {
    const p = await db.position.upsert({ where: { name }, update: {}, create: { name, sortOrder: max + (i + 1) * 10 } })
    positions.set(name, p.id)
  }
  const location = await db.workLocation.upsert({ where: { name: LOCATION.name }, update: { address: LOCATION.address }, create: LOCATION })
  return { companies, departments, positions, locationId: location.id }
}

/** Người dùng thử cũ (dev:*, @example.test): xoá nếu chưa có dữ liệu nào, không thì khoá tài khoản. */
async function retireLegacyUsers() {
  const legacy = await db.user.findMany({ where: { email: { endsWith: "@example.test" } }, select: { id: true, email: true } })
  for (const u of legacy) {
    try {
      await withTransaction(async (tx) => {
        await tx.department.updateMany({ where: { headId: u.id }, data: { headId: null } })
        await tx.employeeAssignment.updateMany({ where: { managerId: u.id }, data: { managerId: null } })
        await tx.employeeAssignment.deleteMany({ where: { userId: u.id } })
        await tx.userRole.deleteMany({ where: { userId: u.id } })
        await tx.webauthnChallenge.deleteMany({ where: { userId: u.id } })
        await tx.user.delete({ where: { id: u.id } })
      })
    } catch {
      await db.user.update({ where: { id: u.id }, data: { disabledAt: new Date() } })
    }
  }
  // Phòng ban cũ không còn ai
  await db.department.deleteMany({ where: { name: { in: ["Vận hành", "Ban giám đốc"] }, assignments: { none: {} }, children: { none: {} } } })
  if (legacy.length) console.log(`  · ${legacy.length} người dùng thử cũ (@example.test) đã gỡ / khoá`)
}

async function seedPeople(org: Awaited<ReturnType<typeof seedOrganization>>, resetPasswords: boolean) {
  const password = env.SEED_DEFAULT_PASSWORD
  if (!password) throw new Error("Thiếu SEED_DEFAULT_PASSWORD trong .env (mật khẩu ban đầu cho tài khoản demo)")
  const err = passwordError(password)
  if (err) throw new Error(`SEED_DEFAULT_PASSWORD: ${err}`)
  const hash = await hashPassword(password)
  const roles = new Map((await db.role.findMany({ select: { id: true, code: true } })).map((r) => [r.code, r.id]))
  const ids = new Map<string, string>()

  // 1. Tài khoản
  for (const p of PEOPLE) {
    const existing = await db.user.findUnique({ where: { email: p.email }, select: { id: true, passwordHash: true } })
    const data = { fullName: p.fullName, employeeCode: p.code, onboardedAt: new Date("2026-10-27T02:00:00Z"), firstSeenOn: toDate("2026-10-27") }
    const u = existing
      ? await db.user.update({
          where: { id: existing.id },
          data: { ...data, ...(resetPasswords || !existing.passwordHash ? { passwordHash: hash, tokenVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null } : {}) },
        })
      : await db.user.create({ data: { email: p.email, passwordHash: hash, ...data } })
    ids.set(p.email, u.id)
  }
  const hr = ids.get(M("giauttn"))!
  // 2. Phân công (thay toàn bộ), vai trò (đúng danh sách), miễn chấm công, trưởng phòng
  for (const p of PEOPLE) {
    const userId = ids.get(p.email)!
    await withTransaction(async (tx) => {
      await tx.employeeAssignment.deleteMany({ where: { userId } })
      for (const a of p.assignments) {
        await tx.employeeAssignment.create({
          data: {
            userId,
            companyId: org.companies.get(a.company)!,
            departmentId: org.departments.get(`${a.company}|${a.department}`)!,
            positionId: org.positions.get(a.position)!,
            managerId: a.manager ? ids.get(a.manager)! : null,
            workLocationId: org.locationId,
            employmentType: a.type ?? "FULL_TIME",
            startDate: a.start ? toDate(a.start) : null,
            isPrimary: !!a.primary,
          },
        })
      }
      const roleIds = p.roles.map((c) => roles.get(c)!)
      await tx.userRole.deleteMany({ where: { userId, roleId: { notIn: roleIds } } })
      await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId, grantedById: userId === hr ? null : hr })), skipDuplicates: true })
      // BOD → trigger bật miễn chấm công; người khác theo danh sách (HR đánh dấu)
      if (!p.roles.includes("BOD")) await tx.user.update({ where: { id: userId }, data: { attendanceExempt: !!p.exempt } })
      for (const [company, dept] of p.headOf ?? []) {
        await tx.department.update({ where: { id: org.departments.get(`${company}|${dept}`)! }, data: { headId: userId } })
      }
    })
  }
  return ids
}

async function seedPolicyAndNetworks(ids: Map<string, string>) {
  const hr = ids.get(M("giauttn"))!
  let policy = await db.policyVersion.findFirst({ orderBy: { version: "desc" } })
  if (!policy) {
    policy = await db.policyVersion.create({ data: { version: 1, contentMd: POLICY_MD, effectiveFrom: toDate("2026-10-27"), createdById: hr } })
  }
  for (const [email, id] of ids) {
    if (PEOPLE.find((p) => p.email === email)?.roles.includes("BOD")) continue
    await db.policyAcceptance.upsert({
      where: { userId_policyVersionId: { userId: id, policyVersionId: policy.id } },
      update: {},
      create: { userId: id, policyVersionId: policy.id, acceptedAt: new Date("2026-10-27T03:00:00Z") },
    })
  }
  // Máy dev chạy localhost — Admin thêm IP Wi-Fi văn phòng thật ở SCR-019 khi deploy
  await db.$executeRaw`
    INSERT INTO office_networks (id, cidr, kind, label) VALUES
      (gen_random_uuid(), '127.0.0.1/32'::cidr, 'ALLOW'::network_kind, 'Máy dev (localhost) — dữ liệu demo'),
      (gen_random_uuid(), '::1/128'::cidr, 'ALLOW'::network_kind, 'Máy dev (localhost IPv6) — dữ liệu demo')
    ON CONFLICT (cidr) DO NOTHING`
}

/** Hồ sơ chấm công của một người: tỉ lệ đi muộn / nghỉ phép / WFH khác nhau cho giống thật. */
const PROFILE: Record<string, { late: number; leave: number; wfh: number; overtime: number }> = {
  [M("thuannm")]: { late: 0.04, leave: 0, wfh: 0.05, overtime: 0.5 },
  [M("trietlm")]: { late: 0.1, leave: 0.05, wfh: 0, overtime: 0.3 },
  [M("ducpht")]: { late: 0.15, leave: 0, wfh: 0.05, overtime: 0.2 },
  [M("nhihl")]: { late: 0.05, leave: 0.05, wfh: 0, overtime: 0.15 },
  [M("namtp")]: { late: 0.03, leave: 0, wfh: 0, overtime: 0.4 },
  [M("liemtk")]: { late: 0.2, leave: 0.05, wfh: 0, overtime: 0.1 },
  [M("datpv")]: { late: 0.02, leave: 0, wfh: 0, overtime: 0.6 },
  [M("nhanviensolace")]: { late: 0.02, leave: 0.05, wfh: 0, overtime: 0 },
  [M("thynta")]: { late: 0.08, leave: 0, wfh: 0.08, overtime: 0.2 },
  [M("phuvv")]: { late: 0.12, leave: 0.05, wfh: 0.05, overtime: 0.35 },
  [M("tailhp")]: { late: 0.25, leave: 0, wfh: 0, overtime: 0.2 },
  [M("tiennd")]: { late: 0.06, leave: 0.05, wfh: 0, overtime: 0.1 },
}

async function seedAttendance(ids: Map<string, string>) {
  const now = new Date()
  const today = localDate(now, TZ)
  const nowMinute = minuteOfDay(now, TZ)
  const calendar = await calendarMap(db, FROM, today)
  const days: string[] = []
  for (let d = FROM; d <= today; d = addDays(d, 1)) if (isWorkday(d, calendar.get(d) ?? null)) days.push(d)
  const rules = new Map<string, Awaited<ReturnType<typeof rulesFor>>>()
  for (const d of days) rules.set(d, await rulesFor(db, d))
  const hr = ids.get(M("giauttn"))!
  const subjects = PEOPLE.filter((p) => !p.exempt && !p.roles.includes("BOD"))

  const managerOf = (p: Person) => ids.get(p.assignments.find((a) => a.primary)?.manager ?? "") ?? hr
  let events = 0
  await Promise.all(
    subjects.map(async (p) => {
      const userId = ids.get(p.email)!
      const prof = PROFILE[p.email] ?? { late: 0.1, leave: 0, wfh: 0, overtime: 0.2 }
      // Thiết bị mẫu (đã thu hồi — người dùng thử đăng ký điện thoại thật)
      let device = await db.device.findFirst({ where: { userId, label: { startsWith: "Điện thoại (dữ liệu mẫu)" } } })
      device ??= await db.device.create({
        data: {
          userId, label: "Điện thoại (dữ liệu mẫu)", status: "REVOKED", credentialId: new Uint8Array(randomBytes(32)), credentialPublicKey: new Uint8Array(randomBytes(77)), signCount: BigInt(0),
          transports: ["internal"], backupEligible: false, backupState: false, userAgent: "seed", reviewedById: hr,
          reviewedAt: new Date("2026-10-27T02:30:00Z"), reviewNote: "Thiết bị dữ liệu mẫu — đăng ký điện thoại thật để chấm công",
        },
      })
      // Ngày đã có lần chấm hoặc đơn nghỉ / WFH (lần chạy trước) thì bỏ qua — chạy lại không tạo trùng
      const ymd = (d: Date) => d.toISOString().slice(0, 10)
      const range = { userId, fromDate: { gte: toDate(FROM) } }
      const [evs, leaves, wfhs] = await Promise.all([
        db.attendanceEvent.findMany({ where: { userId, workDate: { gte: toDate(FROM) } }, select: { workDate: true } }),
        db.leaveRequest.findMany({ where: range, select: { fromDate: true } }),
        db.wfhRequest.findMany({ where: range, select: { fromDate: true } }),
      ])
      const have = new Set([...evs.map((e) => ymd(e.workDate!)), ...leaves.map((r) => ymd(r.fromDate)), ...wfhs.map((r) => ymd(r.fromDate))])
      for (const date of days) {
        if (have.has(date)) continue
        const isToday = date === today
        if (isToday && p.email === DEMO_TODAY_BLANK) continue
        const k = `${p.email}|${date}`
        const r = rules.get(date)!
        // Ngày nghỉ phép / WFH cả ngày đã duyệt (không chấm công) — chỉ ngày đã qua
        if (!isToday && rnd(`${k}|leave`) < prof.leave) {
          await db.leaveRequest.create({
            data: {
              userId, fromDate: toDate(date), toDate: toDate(date), part: "FULL", leaveType: rnd(`${k}|lt`) < 0.7 ? "ANNUAL" : "SICK",
              reason: rnd(`${k}|lt`) < 0.7 ? "Việc gia đình" : "Ốm, đi khám", status: "APPROVED", reviewedById: managerOf(p),
              reviewedAt: at(addDays(date, -1), 17 * 60), createdAt: at(addDays(date, -2), 10 * 60),
            },
          })
          continue
        }
        if (!isToday && rnd(`${k}|wfh`) < prof.wfh) {
          await db.wfhRequest.create({
            data: {
              userId, fromDate: toDate(date), toDate: toDate(date), part: "FULL", reason: "Chờ thợ sửa điện ở nhà", status: "APPROVED",
              reviewedById: managerOf(p), reviewedAt: at(addDays(date, -1), 16 * 60), createdAt: at(addDays(date, -1), 9 * 60),
            },
          })
          continue
        }
        const late = rnd(`${k}|late`) < prof.late
        const inMin = late ? r.workStart + between(`${k}|in`, 4, 38) : r.workStart - between(`${k}|in`, 3, 42)
        const ot = rnd(`${k}|ot`) < prof.overtime
        const outMin = Math.min(r.checkClose - 5, r.workEnd + (ot ? between(`${k}|out`, 25, 110) : between(`${k}|out`, 0, 20)))
        if (isToday && inMin > nowMinute) continue // chưa tới giờ vào
        const withOut = !isToday || outMin < nowMinute - 30
        await withTransaction(
          async (tx: Tx) => {
            await lockUser(tx, userId)
            await insertEvent(tx, { userId, kind: "IN", at: at(date, inMin), deviceId: device!.id, key: `seed:${k}:IN` })
            if (date >= POINTS_FROM) await openBox(tx, { userId, date, inAt: at(date, inMin), source: "PASSKEY", timeZone: TZ })
            if (withOut) {
              await insertEvent(tx, { userId, kind: "OUT", at: at(date, outMin), deviceId: device!.id, key: `seed:${k}:OUT` })
              if (date >= POINTS_FROM) await settleDay(tx, { userId, date, today: date, timeZone: TZ })
            }
          },
          { timeout: 60_000 },
        )
        events += withOut ? 2 : 1
      }
    }),
  )
  console.log(`  · ${events} lần chấm (${days[0]} → ${today}, ${days.length} ngày làm việc, ${subjects.length} người chấm công)`)
}

async function insertEvent(tx: Tx, e: { userId: string; kind: "IN" | "OUT"; at: Date; deviceId: string; key: string }) {
  await tx.$executeRaw`
    INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, device_id, ip, created_by_id, idempotency_key, selfie_missing, created_at)
    VALUES (gen_random_uuid(), ${e.userId}::uuid, ${e.kind}::attendance_kind, ${e.at}, 'PASSKEY'::event_source, ${e.deviceId}::uuid,
            '203.0.113.10'::inet, ${e.userId}::uuid, ${e.key}, false, ${e.at})
    ON CONFLICT (idempotency_key) DO NOTHING`
}

/** Vài đơn đang chờ để demo duyệt (quản lý trực tiếp: Nghĩa, Trí). Bỏ qua nếu đã có đơn chờ. */
async function seedPendingRequests(ids: Map<string, string>) {
  const today = localDate(new Date(), TZ)
  const has = async (email: string) => {
    const userId = ids.get(email)!
    const where = { userId, status: "PENDING" as const }
    const n = await Promise.all([db.leaveRequest.count({ where }), db.wfhRequest.count({ where }), db.correctionRequest.count({ where })])
    return n.some((x) => x > 0)
  }
  const next = (n: number) => {
    let d = today
    for (let i = 0; i < n; ) {
      d = addDays(d, 1)
      if (new Date(`${d}T00:00:00Z`).getUTCDay() !== 0) i++
    }
    return d
  }
  const jobs: [string, Parameters<typeof submitRequest>[2]][] = [
    [M("trietlm"), { kind: "LEAVE", fromDate: next(2), toDate: next(2), part: "FULL", leaveType: "ANNUAL", reason: "Về quê đám cưới em họ" }],
    [M("ducpht"), { kind: "WFH", fromDate: next(1), toDate: next(1), part: "PM", reason: "Chiều đưa con đi tiêm phòng, làm việc tại nhà" }],
    [M("phuvv"), { kind: "LEAVE", fromDate: next(3), toDate: next(3), part: "AM", leaveType: "ANNUAL", reason: "Buổi sáng làm thủ tục ngân hàng" }],
    [M("nhihl"), { kind: "CORRECTION", workDate: addDays(today, -1), inTime: "08:05", reason: "Chấm vào bị lỗi mạng, thực tế có mặt lúc 08:05" }],
  ]
  for (const [email, input] of jobs) {
    if (await has(email)) continue
    try {
      await withTransaction((tx) => submitRequest(tx, { id: ids.get(email)! }, input, today, { timeZone: TZ }))
    } catch (e) {
      console.warn(`  ! Bỏ qua đơn mẫu của ${email}: ${e instanceof Error ? e.message : e}`)
    }
  }
}

async function main() {
  const resetPasswords = process.argv.includes("--reset-passwords")
  console.log("Seed dữ liệu demo…")
  const org = await seedOrganization()
  console.log(`  · ${COMPANIES.length} công ty, ${DEPARTMENTS.length} phòng ban / bộ phận, ${POSITIONS.length} vị trí`)
  await retireLegacyUsers()
  const ids = await seedPeople(org, resetPasswords)
  console.log(`  · ${PEOPLE.length} tài khoản (mật khẩu ban đầu = SEED_DEFAULT_PASSWORD${resetPasswords ? ", đã đặt lại" : ""})`)
  await seedPolicyAndNetworks(ids)
  await seedAttendance(ids)
  await seedPendingRequests(ids)
  console.log("Xong.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
