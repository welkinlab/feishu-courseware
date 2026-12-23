"use server";

import { redirect } from "next/navigation";
import { requestOtp, verifyOtp } from "@/lib/auth/otp";
import { safeNextPath } from "@/lib/auth/redirect";
import { getClientIp } from "@/lib/auth/request";
import { destroySession } from "@/lib/auth/session";

export interface LoginState {
  error?: string;
  message?: string;
  demoCode?: string;
  ok?: boolean;
  next?: string;
}

/** 请求登录验证码；实际限流和 challenge 创建在 lib/auth/otp.ts。 */
export async function requestCodeAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const phone = String(formData.get("phone") ?? "");
  const result = await requestOtp(phone, await getClientIp());
  return {
    ok: result.ok,
    error: result.ok ? undefined : result.message,
    message: result.ok ? result.message : undefined,
    demoCode: result.demoCode,
  };
}

/** 校验验证码并返回角色允许的安全跳转地址。 */
export async function verifyCodeAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const phone = String(formData.get("phone") ?? "");
  const code = String(formData.get("code") ?? "");
  const next = String(formData.get("next") ?? "");
  const user = await verifyOtp(phone, code, await getClientIp());

  if (!user) {
    return { error: "验证码错误、已过期，或该手机号暂无访问权限" };
  }

  return { ok: true, next: safeNextPath(next, user.role) };
}

/** 退出当前会话并回到首页。 */
export async function logoutAction() {
  await destroySession();
  redirect("/");
}
