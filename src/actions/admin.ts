"use server";

import { revalidatePath } from "next/cache";
import { isValidPhone, normalizePhone } from "@/lib/auth/phone";
import { requireAdmin } from "@/lib/auth/session";
import { saveArticleVisibility } from "@/lib/content/article-visibility";
import { listPublishedArticles } from "@/lib/content/feishu-articles";
import { saveSiteSettings } from "@/lib/content/site-settings";
import {
  SITE_NAME_MAX_LENGTH,
  SITE_SUBTITLE_MAX_LENGTH,
} from "@/lib/site";
import {
  createReader,
  findUserById,
  findUserByPhone,
  setUserDisabled,
} from "@/lib/db/users";

export interface WhitelistActionState {
  error?: string;
  success?: string;
}

export interface SiteSettingsActionState {
  error?: string;
  success?: string;
}

/** 管理员修改站点名称与副标题；保存后刷新全站布局与页面。 */
export async function updateSiteSettingsAction(
  _previousState: SiteSettingsActionState,
  formData: FormData,
): Promise<SiteSettingsActionState> {
  await requireAdmin();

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
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/admin");
  return { success: "站点设置已保存" };
}

/** 管理员逐篇切换公开状态；只接受当前文章列表中的 id。 */
export async function setArticleVisibilityAction(formData: FormData) {
  await requireAdmin();

  const articleId = String(formData.get("articleId") ?? "");
  const isPublic = formData.get("isPublic") === "true";
  const articles = await listPublishedArticles();

  if (!articles.some((article) => article.id === articleId)) return;

  await saveArticleVisibility(articleId, isPublic);
  revalidatePath("/admin");
  revalidatePath("/");
}

/** 添加白名单读者；重复手机号直接返回业务错误。 */
export async function addPhoneAction(
  _previousState: WhitelistActionState,
  formData: FormData,
): Promise<WhitelistActionState> {
  await requireAdmin();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(phone)) return { error: "请输入有效的中国大陆手机号" };

  const existing = await findUserByPhone(phone);
  if (existing) return { error: "该手机号已在白名单中" };

  await createReader(phone);
  revalidatePath("/admin/whitelist");
  return { success: "手机号已加入白名单" };
}

/** 停用/恢复读者；停用时会同步删除其现有会话。 */
export async function togglePhoneAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const user = await findUserById(id);

  if (!user || user.role === "ADMIN") return;

  await setUserDisabled(id, user.disabledAt === null);
  revalidatePath("/admin/whitelist");
}
