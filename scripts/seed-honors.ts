/**
 * Dữ liệu minh hoạ cho SCR-026 Vinh danh tháng (FR-051) — CHỈ môi trường dev (DEV_LOGIN=1, không phải production).
 *
 *   pnpm db:seed:honors                  tạo / bổ sung (chạy lại được nhiều lần)
 *   pnpm db:seed:honors --dev-employee   thêm: biến "Nhân viên Thử" (dev:employee) thành người chuyên cần tháng này
 *   pnpm db:seed:honors --remove         xoá sạch nhân viên minh hoạ (không hoàn tác phần --dev-employee)
 *
 * Nhân viên giả ("demo:honor-*", email @example.test) đã onboarding, chấm vào / ra mọi ngày làm việc của tháng này tới hôm qua
 * theo lịch làm việc thật của app (Chủ nhật, lễ, Thứ 7 trước 14/11 bỏ qua):
 *   - 8 người đặt tên tay: 5 Kim cương, 1 Kim cương tự ẩn tên, 1 đi muộn 1 ngày, 1 vắng 1 ngày (2 người cuối không bao giờ hiện);
 *   - EXTRA người Kim cương sinh tự động ở 8 phòng ban — để bảng vàng có quy mô như thật (PO 17/11: "có thể rất nhiều người").
 * Lần chấm ghi nguồn "Ngoại lệ thiết bị" (không cần Passkey thật); không phát điểm.
 *
 * --dev-employee: với từng ngày làm việc từ đầu tháng tới hôm qua của "Nhân viên Thử", vô hiệu (voided — có dấu vết, không xoá)
 * lần chấm cũ và ghi lần chấm đúng giờ đủ giờ; hôm nay nếu đã chấm vào muộn thì thay bằng 08:2x. Chạy lại không tạo trùng.
 */
import { calendarMap } from "@/features/attendance/calendar"
import { addDays, isWorkday, monthStart } from "@/features/attendance/engine/workday"
import { getHonorBoard, isHonored } from "@/features/rewards/honors"
import { db } from "@/lib/db"
import { devLoginEnabled, env } from "@/lib/env"
import { Prisma } from "@/lib/generated/prisma/client"
import { minuteOfDay } from "@/features/attendance/engine/work-minutes"
import { localDate } from "@/lib/time"

type Demo = { key: string; fullName: string; department: string; hidden?: boolean; lateDay?: number; absentDay?: number }

const NAMED: Demo[] = [
  { key: "lan-anh", fullName: "Nguyễn Thị Lan Anh", department: "Kinh doanh" },
  { key: "khoa", fullName: "Trần Minh Khoa", department: "Công nghệ" },
  { key: "yen", fullName: "Lê Hoàng Yến", department: "Marketing" },
  { key: "bao", fullName: "Phạm Quốc Bảo", department: "Vận hành" },
  { key: "ha", fullName: "Võ Thu Hà", department: "Kế toán" },
  { key: "huy", fullName: "Đặng Gia Huy", department: "Công nghệ", hidden: true },
  { key: "tam", fullName: "Bùi Thanh Tâm", department: "Kinh doanh", lateDay: 3 },
  { key: "mai", fullName: "Hồ Ngọc Mai", department: "Marketing", absentDay: 5 },
]

/** Số người Kim cương sinh thêm */
const EXTRA = 34
const FAMILY = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"]
const MIDDLE = ["Văn", "Thị", "Minh", "Thanh", "Quốc", "Ngọc", "Gia", "Đức", "Thu", "Hải", "Bảo", "Khánh"]
const GIVEN = [
  "An", "Bình", "Chi", "Dũng", "Duy", "Giang", "Hiếu", "Hoa", "Hùng", "Hương", "Khang", "Linh", "Long", "Lộc", "My", "Nam", "Ngân", "Nhi",
  "Phong", "Phúc", "Quân", "Quỳnh", "Sơn", "Tài", "Thảo", "Thắng", "Trang", "Trí", "Trinh", "Tú", "Tuấn", "Uyên", "Vy", "Xuân",
]
const DEPARTMENTS = ["Kinh doanh", "Công nghệ", "Marketing", "Vận hành", "Kế toán", "Nhân sự", "Chăm sóc khách hàng", "Kho vận"]

const DEMO: Demo[] = [
  ...NAMED,
  ...Array.from({ length: EXTRA }, (_, i) => ({
    key: `gen-${String(i + 1).padStart(2, "0")}`,
    fullName: `${FAMILY[(i * 7) % FAMILY.length]} ${MIDDLE[(i * 5) % MIDDLE.length]} ${GIVEN[i % GIVEN.length]}`,
    department: DEPARTMENTS[(i * 3) % DEPARTMENTS.length]!,
  })),
]
const PREFIX = "demo:honor-"
const SEED_KEY = "seed-honor:" // idempotency_key của lần chấm do script này ghi cho "Nhân viên Thử"

/** Số giả ngẫu nhiên ổn định theo (người, ngày) — chạy lại ra cùng giờ chấm. */
function jitter(seed: string, max: number) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return Math.abs(h) % (max + 1)
}
const at = (date: string, m: number) => {
  const hh = String(Math.floor(m / 60)).padStart(2, "0")
  const mm = String(m % 60).padStart(2, "0")
  return new Date(`${date}T${hh}:${mm}:00+07:00`)
}
/** Vào 07:45–08:20 (≤ giờ vào quy định 08:30 → Đúng giờ), ra 17:35–18:10 (đủ 8 tiếng) */
const onTimeIn = (key: string, date: string) => 7 * 60 + 45 + jitter(`${key}${date}in`, 35)
const outAt = (key: string, date: string) => 17 * 60 + 35 + jitter(`${key}${date}out`, 35)

async function workdaysUntilYesterday(today: string) {
  const from = monthStart(today)
  const yesterday = addDays(today, -1)
  if (yesterday < from) throw new Error("Hôm nay là ngày 1 — chưa có ngày nào trong tháng để chấm thử, chạy lại từ ngày 2")
  const calendar = await calendarMap(db, from, yesterday)
  const days: string[] = []
  for (let d = from; d <= yesterday; d = addDays(d, 1)) if (isWorkday(d, calendar.get(d) ?? null)) days.push(d)
  return days
}

async function remove() {
  const users = await db.user.findMany({ where: { ssoSubject: { startsWith: PREFIX } }, select: { id: true } })
  const ids = users.map((u) => u.id)
  if (!ids.length) return console.log("Không có dữ liệu minh hoạ để xoá")
  await db.$transaction([
    db.attendanceEvent.deleteMany({ where: { userId: { in: ids } } }),
    db.user.deleteMany({ where: { id: { in: ids } } }),
  ])
  console.log(`Đã xoá ${ids.length} nhân viên minh hoạ và lần chấm của họ`)
}

async function seedDemo(days: string[]) {
  const company = (await db.company.findFirst({ orderBy: { createdAt: "asc" } })) ?? (await db.company.create({ data: { name: "Fado" } }))
  const position = await db.position.findUnique({ where: { name: "Nhân viên" } })
  const manager = await db.user.findUnique({ where: { ssoSubject: "dev:manager" }, select: { id: true } })
  const deptIds = new Map<string, string>()
  const department = async (name: string) => {
    if (!deptIds.has(name)) {
      const d =
        (await db.department.findUnique({ where: { companyId_name: { companyId: company.id, name } } })) ??
        (await db.department.create({ data: { companyId: company.id, name } }))
      deptIds.set(name, d.id)
    }
    return deptIds.get(name)!
  }

  let total = 0
  for (const p of DEMO) {
    const profile = {
      fullName: p.fullName, companyId: company.id, departmentId: await department(p.department), positionId: position?.id ?? null,
      managerId: manager?.id ?? null, honorHidden: !!p.hidden,
    }
    const user = await db.user.upsert({
      where: { ssoSubject: `${PREFIX}${p.key}` },
      update: profile,
      create: { ssoSubject: `${PREFIX}${p.key}`, email: `demo.${p.key}@example.test`, onboardedAt: new Date(), ...profile },
    })
    const rows = days.flatMap((date, i) => {
      if (p.absentDay === i) return []
      const inMin = p.lateDay === i ? 9 * 60 + 5 : onTimeIn(p.key, date)
      return [
        Prisma.sql`(gen_random_uuid(), ${user.id}::uuid, 'IN', ${at(date, inMin)}, 'DEVICE_EXCEPTION', ${user.id}::uuid)`,
        Prisma.sql`(gen_random_uuid(), ${user.id}::uuid, 'OUT', ${at(date, outAt(p.key, date))}, 'DEVICE_EXCEPTION', ${user.id}::uuid)`,
      ]
    })
    // Một vào / một ra mỗi ngày (unique một phần) → chạy lại thì bỏ qua ngày đã có
    total += rows.length
      ? await db.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id)
          VALUES ${Prisma.join(rows)} ON CONFLICT DO NOTHING`
      : 0
  }
  console.log(`${DEMO.length} nhân viên minh hoạ (${NAMED.length} đặt tên tay + ${EXTRA} sinh tự động), +${total} lần chấm mới`)
}

/** "Nhân viên Thử" (dev:employee) → đúng giờ, đủ giờ mọi ngày làm việc của tháng tới hôm qua; hôm nay vào muộn → 08:2x. */
async function seedDevEmployee(days: string[], today: string) {
  const u = await db.user.findUnique({ where: { ssoSubject: "dev:employee" }, select: { id: true, fullName: true } })
  if (!u) throw new Error("Chưa có tài khoản dev:employee — chạy pnpm db:seed trước")
  let fixed = 0
  await db.$transaction(
    async (tx) => {
      const todo = [...days]
      // Hôm nay: chỉ thay lần chấm vào muộn (giữ nguyên lần ra nếu có)
      const todayIn = await tx.attendanceEvent.findFirst({
        where: { userId: u.id, kind: "IN", voidedAt: null, workDate: new Date(`${today}T00:00:00Z`) },
        select: { id: true, occurredAt: true, idempotencyKey: true },
      })
      for (const date of todo) {
        const key = `${SEED_KEY}${u.id}:${date}`
        if (await tx.attendanceEvent.findUnique({ where: { idempotencyKey: `${key}:IN` }, select: { id: true } })) continue
        await tx.attendanceEvent.updateMany({
          where: { userId: u.id, voidedAt: null, workDate: new Date(`${date}T00:00:00Z`) },
          data: { voidedAt: new Date(), voidedById: u.id },
        })
        await tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id, idempotency_key) VALUES
          (gen_random_uuid(), ${u.id}::uuid, 'IN', ${at(date, onTimeIn("dev-employee", date))}, 'DEVICE_EXCEPTION', ${u.id}::uuid, ${`${key}:IN`}),
          (gen_random_uuid(), ${u.id}::uuid, 'OUT', ${at(date, outAt("dev-employee", date))}, 'DEVICE_EXCEPTION', ${u.id}::uuid, ${`${key}:OUT`})`
        fixed++
      }
      if (todayIn && minuteOfDay(todayIn.occurredAt, env.APP_TIMEZONE) > 8 * 60 + 30) {
        await tx.attendanceEvent.update({ where: { id: todayIn.id }, data: { voidedAt: new Date(), voidedById: u.id } })
        await tx.$executeRaw`INSERT INTO attendance_events (id, user_id, kind, occurred_at, source, created_by_id, idempotency_key) VALUES
          (gen_random_uuid(), ${u.id}::uuid, 'IN', ${at(today, 8 * 60 + 20)}, 'DEVICE_EXCEPTION', ${u.id}::uuid, ${`${SEED_KEY}${u.id}:${today}:IN`})
          ON CONFLICT DO NOTHING`
        console.log(`${u.fullName}: lần chấm vào hôm nay đổi thành 08:20`)
      }
    },
    { timeout: 120_000, maxWait: 10_000 },
  )
  const honored = await isHonored(db, { userId: u.id, today, timeZone: env.APP_TIMEZONE })
  console.log(`${u.fullName}: sửa ${fixed} ngày → ${honored ? "💎 đang giữ Kim cương" : "CHƯA đạt Kim cương (kiểm đơn phép / bù công tháng này)"}`)
}

async function main() {
  if (!devLoginEnabled()) throw new Error("Chỉ chạy ở môi trường dev (DEV_LOGIN=1, NODE_ENV khác production)")
  if (process.argv.includes("--remove")) return remove()
  const today = localDate(new Date(), env.APP_TIMEZONE)
  const days = await workdaysUntilYesterday(today)
  await seedDemo(days)
  if (process.argv.includes("--dev-employee")) await seedDevEmployee(days, today)
  const c = (await getHonorBoard(db, { today, timeZone: env.APP_TIMEZONE, meId: null })).current
  console.log(`\n${days.length} ngày làm việc (${days[0]} → ${days.at(-1)}). Bảng vàng tháng này: ${c.diamondCount} người Kim cương, ${c.hiddenCount} ẩn tên`)
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
