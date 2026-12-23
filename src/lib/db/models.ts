import type { User } from "@prisma/client";

export type UserRole = "READER" | "ADMIN";

/** 供后台表格使用的扁平用户结构，时间戳统一转换成毫秒数字。 */
export interface UserRow {
  id: string;
  phone: string;
  role: UserRole;
  disabled_at: number | null;
  created_at: number;
  updated_at: number;
  last_login_at: number | null;
}

/** 服务端会话中暴露给页面的最小用户信息。 */
export interface SessionUser {
  id: string;
  phone: string;
  role: UserRole;
}

export function toMillis(value: bigint | null): number | null {
  return value === null ? null : Number(value);
}

export function toUserRole(value: string): UserRole {
  return value === "ADMIN" ? "ADMIN" : "READER";
}

/** Prisma 的 BigInt 时间戳不能直接交给 React 表单/序列化，这里统一转换。 */
export function toUserRow(user: User): UserRow {
  return {
    id: user.id,
    phone: user.phone,
    role: toUserRole(user.role),
    disabled_at: toMillis(user.disabledAt),
    created_at: Number(user.createdAt),
    updated_at: Number(user.updatedAt),
    last_login_at: toMillis(user.lastLoginAt),
  };
}
