"use server"

import { redirect } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { AppError, toActionError, type ActionResult } from "@/lib/errors"
import { safeReturnTo } from "@/lib/oidc"
import { createSession } from "@/lib/session"
import { authenticatePassword, changeOwnPassword } from "./password-login"

export type LoginState = { error?: string; email?: string } | null

/** API-068 (form SCR-001) — đăng nhập email + mật khẩu → cookie access token 12 giờ → về trang đang mở dở. */
export async function passwordLogin(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim()
  const password = String(form.get("password") ?? "")
  const returnTo = safeReturnTo(String(form.get("returnTo") ?? "/"))
  if (!email || !password) return { error: "Vui lòng nhập email và mật khẩu", email }
  try {
    const r = await authenticatePassword({ email, password })
    await createSession({ userId: r.userId, tokenVersion: r.tokenVersion, amr: "pwd" })
  } catch (e) {
    if (e instanceof AppError) return { error: e.message, email }
    console.error("[auth] password login failed", e)
    return { error: "Có lỗi, vui lòng thử lại", email }
  }
  redirect(returnTo) // ngoài try (Next.js ném NEXT_REDIRECT)
}

/** API-071 — tự đổi mật khẩu; phiên hiện tại được ký lại, phiên ở thiết bị khác bị đăng xuất. */
export async function changePassword(input: { current: string; next: string }): Promise<ActionResult<{ ok: true }>> {
  const user = await requireUser()
  try {
    const r = await changeOwnPassword(user.id, input)
    await createSession({ userId: user.id, tokenVersion: r.tokenVersion, amr: "pwd" })
    return { ok: true, data: { ok: true } }
  } catch (e) {
    return toActionError(e)
  }
}
