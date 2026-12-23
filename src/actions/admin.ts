"use server";

import { revalidatePath } from "next/cache";
import {
  computeExpiryTimestamp,
  isInitialAdminPhone,
  resolveExpiryFromForm,
} from "@/lib/auth/membership";
import { isValidPhone, normalizePhone } from "@/lib/auth/phone";
import { requireAdmin } from "@/lib/auth/session";
import { saveArticleVisibility } from "@/lib/content/article-visibility";
import { formatArticleTitle } from "@/lib/content/articles";
import { listPublishedArticles } from "@/lib/content/feishu-articles";
import { saveSiteSettings } from "@/lib/content/site-settings";
import { recordAuditLog } from "@/lib/db/audit-logs";
import type { UserRole } from "@/lib/db/models";
import {
  createWhitelistUser,
  findUserById,
  findUserByPhone,
  setUserDisabled,
  updateWhitelistUser,
} from "@/lib/db/users";
import {
  SITE_NAME_MAX_LENGTH,
  SITE_SUBTITLE_MAX_LENGTH,
} from "@/lib/site";

export interface WhitelistActionState {
  error?: string;
  success?: string;
}

export interface SiteSettingsActionState {
  error?: string;
  success?: string;
}

function parseRoleInput(raw: FormDataEntryValue | null): UserRole {
  return String(raw ?? "").trim() === "ADMIN" ? "ADMIN" : "READER";
}

function revalidateAdminPages() {
  revalidatePath("/admin");
  revalidatePath("/admin/whitelist");
  revalidatePath("/admin/logs");
}

/** 管理员修改站点名称与副标题；保存后刷新全站布局与页面并记录审计日志。 */
export async function updateSiteSettingsAction(
  _previousState: SiteSettingsActionState,
  formData: FormData,
): Promise<SiteSettingsActionState> {
  const admin = await requireAdmin();

  const siteName = String(formData.get("siteName") ?? "").trim();
  const siteSubtitle = String(formData.get("siteSubtitle") ?? "").trim();

  if (!siteName) return { error: "请输入站点名称" };
  if (siteName.length > SITE_NAME_MAX_LENGTH) {
    return { error: `站点名称不能超过 ${SITE_NAME_MAX_LENGTH} 个字符` };
  }
  if (siteSubtitle.length > SITE_SUBTITLE_MAX_LENGTH) {
    return { error: `副标题不能超过 ${SITE_SUBTITLE_MAX_LENGTH} 个字符` };
  }

  await saveSiteSettings({ siteName, siteSubtitle });
  await recordAuditLog({
    actorId: admin.id,
    actorPhone: admin.phone,
    actorRole: admin.role,
    action: "SITE_SETTINGS_UPDATE",
    targetType: "SITE",
    targetId: "site_settings",
    targetLabel: siteName,
    detail: { siteName, siteSubtitle },
  });

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/logs");
  return { success: "站点设置已保存" };
}

/** 管理员逐篇切换公开状态；只接受当前文章列表中的 id，并写入操作日志。 */
export async function setArticleVisibilityAction(formData: FormData) {
  const admin = await requireAdmin();

  const articleId = String(formData.get("articleId") ?? "");
  const isPublic = formData.get("isPublic") === "true";
  const articles = await listPublishedArticles();
  const article = articles.find((item) => item.id === articleId);

  if (!article) return;

  await saveArticleVisibility(articleId, isPublic);
  await recordAuditLog({
    actorId: admin.id,
    actorPhone: admin.phone,
    actorRole: admin.role,
    action: "ARTICLE_VISIBILITY_CHANGE",
    targetType: "ARTICLE",
    targetId: article.id,
    targetLabel: formatArticleTitle(article.title),
    detail: { isPublic },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/articles");
  revalidatePath("/admin/logs");
  revalidatePath("/");
}

/** 添加白名单用户（仅初始管理员可添加管理员；读者默认 3 年有效期）。 */
export async function addPhoneAction(
  _previousState: WhitelistActionState,
  formData: FormData,
): Promise<WhitelistActionState> {
  const admin = await requireAdmin();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(phone)) return { error: "请输入有效的中国大陆手机号" };

  const existing = await findUserByPhone(phone);
  if (existing) return { error: "该手机号已在白名单中" };

  const role = parseRoleInput(formData.get("role"));
  const actorIsInitialAdmin = isInitialAdminPhone(admin.phone);
  if (role === "ADMIN" && !actorIsInitialAdmin) {
    return { error: "仅初始管理员可添加管理员" };
  }

  let expiresAt: number | null = null;

  if (role === "READER") {
    const preset = String(formData.get("expiryPreset") ?? "3y");
    const customDate = String(formData.get("customExpiryDate") ?? "");
    const resolved = resolveExpiryFromForm(preset, customDate);
    if (!resolved.ok) return { error: resolved.error };
    expiresAt = resolved.expiresAt;
  }

  const created = await createWhitelistUser({ phone, role, expiresAt });
  await recordAuditLog({
    actorId: admin.id,
    actorPhone: admin.phone,
    actorRole: admin.role,
    action: "WHITELIST_ADD",
    targetType: "USER",
    targetId: created.id,
    targetLabel: created.phone,
    detail: { role, expiresAt },
  });

  revalidateAdminPages();
  return { success: role === "ADMIN" ? "管理员已加入白名单" : "手机号已加入白名单" };
}

/** 编辑白名单用户：支持变更手机号、调整有效期，仅初始管理员可管理管理员角色。 */
export async function updateWhitelistUserAction(
  _previousState: WhitelistActionState,
  formData: FormData,
): Promise<WhitelistActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "缺少用户标识" };

  const target = await findUserById(id);
  if (!target) return { error: "未找到该白名单用户" };

  const nextPhone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(nextPhone)) return { error: "请输入有效的中国大陆手机号" };

  const nextRole = parseRoleInput(formData.get("role"));
  const actorIsInitialAdmin = isInitialAdminPhone(admin.phone);
  const targetIsInitialAdmin = isInitialAdminPhone(target.phone);
  const isSelf = target.id === admin.id;

  if (!actorIsInitialAdmin) {
    if (target.role === "ADMIN") {
      return { error: "仅初始管理员可管理管理员账号" };
    }
    if (nextRole === "ADMIN") {
      return { error: "仅初始管理员可将用户升级为管理员" };
    }
  }

  if (targetIsInitialAdmin) {
    if (nextRole !== "ADMIN") {
      return { error: "初始管理员受保护，不可降级为读者" };
    }
    if (nextPhone !== target.phone) {
      return { error: "初始管理员手机号由环境变量配置，不可直接修改" };
    }
  }

  if (isSelf && nextRole !== "ADMIN") {
    return { error: "不能将当前登录账号降级为读者" };
  }

  let nextExpiresAt: number | null = null;
  if (nextRole === "READER") {
    const preset = String(formData.get("expiryPreset") ?? "keep");
    const customDate = String(formData.get("customExpiryDate") ?? "");
    if (preset === "keep") {
      nextExpiresAt =
        target.role === "ADMIN" && target.expiresAt === null
          ? computeExpiryTimestamp()
          : target.expiresAt === null
            ? null
            : Number(target.expiresAt);
    } else {
      const resolved = resolveExpiryFromForm(preset, customDate);
      if (!resolved.ok) return { error: resolved.error };
      nextExpiresAt = resolved.expiresAt;
    }
  }

  const prevExpiresAt = target.expiresAt === null ? null : Number(target.expiresAt);
  const phoneChanged = nextPhone !== target.phone;
  const roleChanged = nextRole !== target.role;
  const expiryChanged =
    nextRole === "READER" &&
    (target.role === "READER" ? nextExpiresAt !== prevExpiresAt : true);

  if (!phoneChanged && !roleChanged && !expiryChanged) {
    return { success: "未检测到变更" };
  }

  const result = await updateWhitelistUser(id, {
    phone: nextPhone,
    role: nextRole,
    expiresAt: nextExpiresAt,
  });

  if (!result.ok) {
    return { error: result.error };
  }

  const now = Date.now();
  if (phoneChanged) {
    await recordAuditLog({
      actorId: admin.id,
      actorPhone: admin.phone,
      actorRole: admin.role,
      action: "WHITELIST_CHANGE_PHONE",
      targetType: "USER",
      targetId: target.id,
      targetLabel: nextPhone,
      detail: { from: target.phone, to: nextPhone },
      createdAt: now,
    });
  }
  if (roleChanged) {
    await recordAuditLog({
      actorId: admin.id,
      actorPhone: admin.phone,
      actorRole: admin.role,
      action: "WHITELIST_UPDATE_ROLE",
      targetType: "USER",
      targetId: target.id,
      targetLabel: nextPhone,
      detail: { from: target.role, to: nextRole },
      createdAt: now + 1,
    });
  }
  if (expiryChanged) {
    await recordAuditLog({
      actorId: admin.id,
      actorPhone: admin.phone,
      actorRole: admin.role,
      action: "WHITELIST_UPDATE_EXPIRY",
      targetType: "USER",
      targetId: target.id,
      targetLabel: nextPhone,
      detail: { from: prevExpiresAt, to: nextExpiresAt },
      createdAt: now + 2,
    });
  }

  revalidateAdminPages();
  return { success: "用户信息已更新" };
}

/** 停用/恢复用户；仅初始管理员可停用/恢复其他管理员，且本人与初始管理员不可停用。 */
export async function togglePhoneAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const user = await findUserById(id);

  if (!user) return;
  if (user.id === admin.id) return;
  if (isInitialAdminPhone(user.phone)) return;
  if (user.role === "ADMIN" && !isInitialAdminPhone(admin.phone)) return;

  const willDisable = user.disabledAt === null;
  const result = await setUserDisabled(id, willDisable);
  if (!result.ok) return;

  await recordAuditLog({
    actorId: admin.id,
    actorPhone: admin.phone,
    actorRole: admin.role,
    action: willDisable ? "WHITELIST_DISABLE" : "WHITELIST_ENABLE",
    targetType: "USER",
    targetId: user.id,
    targetLabel: user.phone,
    detail: { role: user.role },
  });

  revalidateAdminPages();
}
