import type { AuditLog, User } from "@prisma/client";

export type UserRole = "READER" | "ADMIN";

export type AuditAction =
  | "WHITELIST_ADD"
  | "WHITELIST_CHANGE_PHONE"
  | "WHITELIST_UPDATE_ROLE"
  | "WHITELIST_UPDATE_EXPIRY"
  | "WHITELIST_DISABLE"
  | "WHITELIST_ENABLE"
  | "ARTICLE_VISIBILITY_CHANGE"
  | "SITE_SETTINGS_UPDATE"
  | "USER_LOGIN"
  | "USER_LOGOUT";

export type AuditTargetType = "USER" | "ARTICLE" | "SITE";

/** 供后台表格使用的扁平用户结构，时间戳统一转换成毫秒数字。 */
export interface UserRow {
  id: string;
  phone: string;
  role: UserRole;
  disabled_at: number | null;
  expires_at: number | null;
  created_at: number;
  updated_at: number;
  last_login_at: number | null;
}

/** 供后台操作日志页使用的扁平日志结构。 */
export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_phone: string;
  actor_role: UserRole;
  action: AuditAction;
  target_type: AuditTargetType;
  target_id: string;
  target_label: string;
  detail: Record<string, unknown>;
  created_at: number;
}

/** 服务端会话中暴露给页面的最小用户信息。 */
export interface SessionUser {
  id: string;
  phone: string;
  role: UserRole;
}

function toMillis(value: bigint | null): number | null {
  return value === null ? null : Number(value);
}

export function toUserRole(value: string): UserRole {
  return value === "ADMIN" ? "ADMIN" : "READER";
}

function parseDetail(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

/** Prisma 的 BigInt 时间戳不能直接交给 React 表单/序列化，这里统一转换。 */
export function toUserRow(user: User): UserRow {
  return {
    id: user.id,
    phone: user.phone,
    role: toUserRole(user.role),
    disabled_at: toMillis(user.disabledAt),
    expires_at: toMillis(user.expiresAt),
    created_at: Number(user.createdAt),
    updated_at: Number(user.updatedAt),
    last_login_at: toMillis(user.lastLoginAt),
  };
}

export function toAuditLogRow(log: AuditLog): AuditLogRow {
  return {
    id: log.id,
    actor_id: log.actorId,
    actor_phone: log.actorPhone,
    actor_role: toUserRole(log.actorRole),
    action: log.action as AuditAction,
    target_type: log.targetType as AuditTargetType,
    target_id: log.targetId,
    target_label: log.targetLabel,
    detail: parseDetail(log.detail),
    created_at: Number(log.createdAt),
  };
}
