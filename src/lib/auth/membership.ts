import { normalizePhone } from "@/lib/auth/phone";

/** 默认会员有效期（年）。 */
export const DEFAULT_MEMBERSHIP_YEARS = 3;

/** 预设的有效期选项（表单复用）。 */
export type ExpiryPreset = "1y" | "3y" | "permanent" | "custom";

/**
 * 基于参考时间按日历年增加指定年数，并取当天 23:59:59.999 作为到期时间戳。
 * 例如 2026-12-24 + 3 年 -> 2029-12-24 23:59:59.999。
 */
export function computeExpiryTimestamp(
  baseMs: number = Date.now(),
  years: number = DEFAULT_MEMBERSHIP_YEARS,
): number {
  const date = new Date(baseMs);
  const year = date.getFullYear() + years;
  const month = date.getMonth();
  const day = date.getDate();

  // 处理闰年 2 月 29 日加非闰年溢出到 3 月 1 日的边界：回退至 2 月 28 日
  const target = new Date(year, month, day, 23, 59, 59, 999);
  if (target.getMonth() !== month) {
    return new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();
  }
  return target.getTime();
}

/**
 * 解析表单日期字符串（YYYY-MM-DD）为当天 23:59:59.999 的毫秒时间戳。
 * 非法日期格式或不存在的日历日期返回 null。
 */
export function parseExpiryDateInput(raw: string): number | null {
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return null;

  const date = new Date(year, month, day, 23, 59, 59, 999);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/** 将时间戳格式化为 `<input type="date">` 所需的 YYYY-MM-DD。 */
export function formatDateInputValue(timestamp: number | null): string {
  if (timestamp === null) return "";
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** 返回当前毫秒时间戳（供服务端页面统一读取，避免组件内直接调用 Date.now）。 */
export function getCurrentTimestamp(): number {
  return Date.now();
}

/** 判断用户会员是否已过期（管理员和永久有效用户永不过期）。 */
export function isUserExpired(
  user: {
    role: string;
    expiresAt?: bigint | number | null;
    expires_at?: number | null;
  },
  now: number = Date.now(),
): boolean {
  if (user.role === "ADMIN") return false;
  const raw = user.expiresAt !== undefined ? user.expiresAt : user.expires_at;
  if (raw === null || raw === undefined) return false;
  return Number(raw) <= now;
}

/** 返回环境变量配置的初始管理员手机号（与 scripts/seed-admin.ts 保持一致）。 */
export function getInitialAdminPhone(): string {
  return normalizePhone(process.env.ADMIN_PHONE ?? "13800138000");
}

/** 判断指定手机号是否为受保护的初始管理员。 */
export function isInitialAdminPhone(phone: string): boolean {
  const initial = getInitialAdminPhone();
  if (!initial) return false;
  return normalizePhone(phone) === initial;
}

/** 解析后台表单提交的有效期字段（preset + customDate）。 */
export function resolveExpiryFromForm(
  preset: string,
  customDate: string,
  now: number = Date.now(),
): { ok: true; expiresAt: number | null } | { ok: false; error: string } {
  switch (preset) {
    case "1y":
      return { ok: true, expiresAt: computeExpiryTimestamp(now, 1) };
    case "3y":
    case "":
      return { ok: true, expiresAt: computeExpiryTimestamp(now, 3) };
    case "permanent":
      return { ok: true, expiresAt: null };
    case "custom": {
      const parsed = parseExpiryDateInput(customDate);
      if (parsed === null) {
        return { ok: false, error: "请选择有效的到期日期" };
      }
      return { ok: true, expiresAt: parsed };
    }
    default:
      return { ok: false, error: "不支持的有效期选项" };
  }
}
