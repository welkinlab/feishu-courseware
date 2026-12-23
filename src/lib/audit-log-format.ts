import { formatDate } from "@/lib/content/articles";
import type { AuditAction, AuditLogRow } from "@/lib/db/models";

export type AuditLogCategory = "all" | "whitelist" | "content" | "auth";

export interface AuditActionMeta {
  label: string;
  category: Exclude<AuditLogCategory, "all">;
  tone: "neutral" | "accent" | "danger";
}

const ACTION_META: Record<AuditAction, AuditActionMeta> = {
  WHITELIST_ADD: { label: "新增用户", category: "whitelist", tone: "accent" },
  WHITELIST_CHANGE_PHONE: { label: "变更手机号", category: "whitelist", tone: "accent" },
  WHITELIST_UPDATE_ROLE: { label: "变更角色", category: "whitelist", tone: "accent" },
  WHITELIST_UPDATE_EXPIRY: { label: "调整有效期", category: "whitelist", tone: "neutral" },
  WHITELIST_DISABLE: { label: "停用用户", category: "whitelist", tone: "danger" },
  WHITELIST_ENABLE: { label: "恢复用户", category: "whitelist", tone: "accent" },
  ARTICLE_VISIBILITY_CHANGE: { label: "文章权限", category: "content", tone: "neutral" },
  SITE_SETTINGS_UPDATE: { label: "站点设置", category: "content", tone: "neutral" },
  USER_LOGIN: { label: "用户登录", category: "auth", tone: "neutral" },
  USER_LOGOUT: { label: "退出登录", category: "auth", tone: "neutral" },
};

export function getAuditActionMeta(action: AuditAction): AuditActionMeta {
  return ACTION_META[action] ?? { label: action, category: "whitelist", tone: "neutral" };
}

function formatRoleLabel(role: unknown): string {
  return role === "ADMIN" ? "管理员" : "读者";
}

function formatExpiryValue(value: unknown): string {
  if (value === null || value === undefined) return "永久";
  const num = Number(value);
  if (!Number.isFinite(num)) return "永久";
  return formatDate(num);
}

/** 将操作日志的结构化 detail 格式化为简洁可读的摘要文本。 */
export function formatAuditDetail(log: AuditLogRow): string {
  const { detail } = log;
  switch (log.action) {
    case "WHITELIST_ADD": {
      const role = formatRoleLabel(detail.role);
      const expiry = detail.role === "ADMIN" ? "永久" : `有效期至 ${formatExpiryValue(detail.expiresAt)}`;
      return `${role} · ${expiry}`;
    }
    case "WHITELIST_CHANGE_PHONE": {
      const from = typeof detail.from === "string" ? detail.from : "—";
      const to = typeof detail.to === "string" ? detail.to : log.target_label;
      return `${from} → ${to}`;
    }
    case "WHITELIST_UPDATE_ROLE": {
      return `${formatRoleLabel(detail.from)} → ${formatRoleLabel(detail.to)}`;
    }
    case "WHITELIST_UPDATE_EXPIRY": {
      return `${formatExpiryValue(detail.from)} → ${formatExpiryValue(detail.to)}`;
    }
    case "WHITELIST_DISABLE":
      return "停用并注销现有会话";
    case "WHITELIST_ENABLE":
      return "恢复登录权限";
    case "ARTICLE_VISIBILITY_CHANGE":
      return detail.isPublic ? "设为公开" : "设为会员";
    case "SITE_SETTINGS_UPDATE": {
      const name = typeof detail.siteName === "string" ? detail.siteName : "";
      const subtitle = typeof detail.siteSubtitle === "string" ? detail.siteSubtitle : "";
      return subtitle ? `${name} · ${subtitle}` : name || "已更新";
    }
    case "USER_LOGIN": {
      const ip = typeof detail.ip === "string" && detail.ip !== "unknown" ? detail.ip : "";
      return ip ? `验证码登录 · ${ip}` : "验证码登录";
    }
    case "USER_LOGOUT":
      return "主动退出会话";
    default:
      return "—";
  }
}

/** 格式化操作日志时间戳（YYYY/MM/DD HH:mm）。 */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}/${month}/${day} ${hour}:${minute}`;
}
