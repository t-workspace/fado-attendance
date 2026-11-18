import { DEVICE_STATUS, type DeviceStatusValue } from "@/features/devices/labels"
import type { CalendarKind } from "@/features/attendance/engine/workday"
import { CALENDAR_KIND } from "@/features/attendance/labels"
import { roleLabel } from "@/lib/rbac"

const ACTION_LABELS: Record<string, string> = {
  "device.approve": "Duyệt thiết bị",
  "device.reject": "Từ chối thiết bị",
  "device.revoke": "Thu hồi thiết bị",
  "device_exception.grant": "Bật ngoại lệ thiết bị",
  "device_exception.revoke": "Thu hồi ngoại lệ thiết bị",
  "user.roles": "Đổi vai trò",
  "user.create": "Tạo tài khoản",
  "user.disable": "Khoá tài khoản",
  "user.enable": "Mở khoá tài khoản",
  "user.password.reset": "Đặt lại mật khẩu",
  "user.password.change": "Đổi mật khẩu",
  "user.onboard": "Hoàn tất onboarding",
  "user.employee": "Sửa hồ sơ nhân viên",
  "auth.login": "Đăng nhập",
  "auth.login.failed": "Đăng nhập sai",
  "auth.login.locked": "Khoá tạm do sai mật khẩu",
  "role.create": "Tạo vai trò",
  "role.update": "Sửa vai trò & quyền",
  "role.delete": "Xoá vai trò",
  "assignment.create": "Thêm phân công",
  "assignment.update": "Sửa phân công",
  "assignment.delete": "Xoá phân công",
  "work_location.upsert": "Lưu nơi làm việc",
  "work_location.delete": "Xoá nơi làm việc",
  "office_network.upsert": "Lưu dải IP",
  "office_network.delete": "Xoá dải IP",
  "calendar_day.upsert": "Lưu ngày trong lịch",
  "calendar_day.delete": "Xoá ngày khỏi lịch",
  "greeting.upsert": "Lưu câu chúc",
  "greeting.delete": "Xoá câu chúc",
  "reward_rule_set.create": "Lưu quy tắc điểm",
  "point.adjust": "Điều chỉnh điểm",
  "policy_version.create": "Ban hành nội quy",
  "policy.accept": "Đồng ý nội quy",
  "attendance_event.void": "Gỡ lần chấm nhầm",
  "offday_work_request.create": "Tạo đơn làm ngày nghỉ",
  "offday_work_request.approve": "Duyệt đơn làm ngày nghỉ",
  "offday_work_request.reject": "Từ chối đơn làm ngày nghỉ",
  "offday_work_request.cancel": "Hủy đơn làm ngày nghỉ",
}

/** Nhãn thao tác hiển thị ở SCR-020; lần thử bị BR-001 chặn có hậu tố ".denied". */
export function auditActionLabel(action: string): { label: string; denied: boolean } {
  const denied = action.endsWith(".denied")
  const base = denied ? action.slice(0, -".denied".length) : action
  return { label: ACTION_LABELS[base] ?? base, denied }
}

type Json = Record<string, unknown> | null | undefined

const statusLabel = (s: unknown) => (typeof s === "string" && s in DEVICE_STATUS ? DEVICE_STATUS[s as DeviceStatusValue].label : String(s))
const rolesLabel = (r: unknown) =>
  Array.isArray(r) && r.length ? r.map((x) => roleLabel(String(x))).join(", ") : "Chỉ Nhân viên"

/** "cũ → mới" cho một dòng nhật ký (AC-007: "Chờ duyệt → Đang dùng"). */
export function auditChange(before: unknown, after: unknown, formatDate: (d: Date) => string): string | null {
  const b = before as Json
  const a = after as Json
  if (b?.status !== undefined || a?.status !== undefined) {
    return `${b?.status !== undefined ? statusLabel(b.status) : "—"} → ${a?.status !== undefined ? statusLabel(a.status) : "—"}`
  }
  if (b?.roles !== undefined || a?.roles !== undefined) return `${rolesLabel(b?.roles)} → ${rolesLabel(a?.roles)}`
  if (typeof a?.validTo === "string") return `Hiệu lực đến ${formatDate(new Date(a.validTo))}`
  const net = (x: Json) => (x?.cidr ? `${x.cidr} (${x.kind === "BLOCK" ? "Chặn" : "Văn phòng"})` : "—")
  if (b?.cidr !== undefined || a?.cidr !== undefined) return `${net(b)} → ${net(a)}`
  // API-067 — gỡ lần chấm nhầm: before = { date, kind, time }
  if (a?.voided === true && b) {
    return `Gỡ ${b.kind === "IN" ? "lần vào" : "lần ra"} ${String(b.time)} ngày ${String(b.date)}${a.alsoVoidedOut ? " (kèm lần ra)" : ""}`
  }
  const cal = (x: Json) => (x?.kind ? `${CALENDAR_KIND[x.kind as CalendarKind]?.label ?? x.kind}: ${x.name}` : "—")
  if (b?.date !== undefined || a?.date !== undefined) return `${String(a?.date ?? b?.date)} · ${cal(b)} → ${cal(a)}`
  if (typeof a?.amount === "number") return `${a.amount > 0 ? "+" : ""}${a.amount} điểm · số dư ${String(b?.balance ?? "—")} → ${String(a.balance)}`
  if (a?.version !== undefined) return `Phiên bản ${String(a.version)}, hiệu lực từ ${String(a.effectiveFrom)}`
  const gr = (x: Json) => (typeof x?.text === "string" ? `"${x.text}"${x.active === false ? " (tạm tắt)" : ""}` : "—")
  if (b?.text !== undefined || a?.text !== undefined) return `${gr(b)} → ${gr(a)}`
  return null
}
