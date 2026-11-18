import "server-only"
import { z } from "zod"
import { writeAudit } from "@/lib/audit"
import { db } from "@/lib/db"
import { passwordLoginEnabled } from "@/lib/env"
import { AppError } from "@/lib/errors"
import { dummyHash, hashPassword, passwordError, verifyPassword } from "@/lib/password"
import { lockUser, withTransaction } from "@/lib/transaction"

/**
 * MOD-00 — đăng nhập email + mật khẩu (FR-054, UC-001 Phase demo; ADR-018). Khi dùng chính thức chỉ còn Fado SSO
 * (`AUTH_PASSWORD_LOGIN=0` → mọi lời gọi trả PASSWORD_LOGIN_DISABLED).
 * BR-039: sai 5 lần liên tiếp → khoá tạm 15 phút; câu báo lỗi không cho biết email có tồn tại hay không.
 */
export const MAX_FAILED_LOGINS = 5
export const LOCK_MINUTES = 15

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
})

const invalid = () => new AppError("INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng")

export type LoginResult = { userId: string; tokenVersion: number; fullName: string }

/** API-068 — kiểm email + mật khẩu, cập nhật bộ đếm sai / khoá tạm, ghi nhật ký. Không tạo phiên (bên gọi ký token). */
export async function authenticatePassword(input: { email: string; password: string }, now = new Date()): Promise<LoginResult> {
  if (!passwordLoginEnabled()) throw new AppError("PASSWORD_LOGIN_DISABLED", "Đăng nhập bằng mật khẩu đã tắt — dùng tài khoản Fado SSO")
  const v = loginSchema.safeParse(input)
  if (!v.success) throw invalid()
  const { email, password } = v.data

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, fullName: true, passwordHash: true, tokenVersion: true, disabledAt: true, lockedUntil: true },
  })
  if (!user || !user.passwordHash) {
    await verifyPassword(password, await dummyHash()) // cùng thời gian trả lời với email có thật
    await writeAudit(db, { actorId: user?.id ?? null, action: "auth.login.failed", reason: user ? "Chưa đặt mật khẩu" : "Email không có tài khoản" })
    throw invalid()
  }
  if (user.disabledAt) {
    await writeAudit(db, { actorId: user.id, action: "auth.login.denied", targetType: "user", targetId: user.id, reason: "Tài khoản đã bị khoá" })
    throw new AppError("ACCOUNT_DISABLED", "Tài khoản đã bị khoá — liên hệ Admin")
  }
  if (user.lockedUntil && user.lockedUntil > now) {
    const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000))
    throw new AppError("ACCOUNT_LOCKED", `Sai mật khẩu quá ${MAX_FAILED_LOGINS} lần — thử lại sau ${minutes} phút`)
  }

  const ok = await verifyPassword(password, user.passwordHash)
  return withTransaction(async (tx) => {
    await lockUser(tx, user.id) // hai lần sai cùng lúc không làm lệch bộ đếm
    if (!ok) {
      const row = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { failedLoginCount: true } })
      const count = row.failedLoginCount + 1
      const lock = count >= MAX_FAILED_LOGINS
      await tx.user.update({
        where: { id: user.id },
        data: lock ? { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) } : { failedLoginCount: count },
      })
      await writeAudit(tx, { actorId: user.id, action: lock ? "auth.login.locked" : "auth.login.failed", targetType: "user", targetId: user.id })
      return null
    }
    await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now } })
    await writeAudit(tx, { actorId: user.id, action: "auth.login", targetType: "user", targetId: user.id, after: { method: "password" } })
    return { userId: user.id, tokenVersion: user.tokenVersion, fullName: user.fullName }
  }).then((r) => {
    // Ghi bộ đếm sai đã commit rồi mới báo lỗi (ném trong transaction sẽ rollback bộ đếm)
    if (!r) throw invalid()
    return r
  })
}

/** API-071 — tự đổi mật khẩu: đúng mật khẩu cũ; tăng `token_version` → các phiên khác đăng xuất. Trả phiên bản mới để ký lại cookie. */
export async function changeOwnPassword(userId: string, input: { current: string; next: string }) {
  const err = passwordError(input.next)
  if (err) throw new AppError("VALIDATION_ERROR", err)
  if (input.current === input.next) throw new AppError("VALIDATION_ERROR", "Mật khẩu mới phải khác mật khẩu hiện tại")
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } })
  if (user.passwordHash && !(await verifyPassword(input.current, user.passwordHash))) {
    throw new AppError("INVALID_CREDENTIALS", "Mật khẩu hiện tại không đúng")
  }
  const passwordHash = await hashPassword(input.next)
  return withTransaction(async (tx) => {
    await lockUser(tx, userId)
    const row = await tx.user.update({ where: { id: userId }, data: { passwordHash, tokenVersion: { increment: 1 } }, select: { tokenVersion: true } })
    await writeAudit(tx, { actorId: userId, action: "user.password.change", targetType: "user", targetId: userId })
    return { tokenVersion: row.tokenVersion }
  })
}
