export interface SiteSettings {
  siteName: string;
  siteSubtitle: string;
}

export const SITE_NAME_MAX_LENGTH = 40;
export const SITE_SUBTITLE_MAX_LENGTH = 24;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: "飞书实战课件",
  siteSubtitle: "实战课程",
};

/** 取站点名称首个有效字符作为方形品牌徽标（英文字母自动大写）。 */
export function getSiteBadgeChar(siteName: string) {
  const trimmed = siteName.trim();
  const first = Array.from(trimmed)[0];
  return first ? first.toUpperCase() : "课";
}

/** 清洗 FEISHU_DOC_HOST，只接受合法的纯主机名，用于 preconnect 等 HTML 输出。 */
export function sanitizeFeishuDocHost(value: string | undefined) {
  const raw = value?.trim();
  if (!raw) return undefined;
  const candidate = raw.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (!candidate || /[/?#@\s]/.test(candidate)) return undefined;
  try {
    const url = new URL(`https://${candidate}`);
    if (!url.hostname || url.pathname !== "/") return undefined;
    if (!/^[a-z0-9.-]+$/i.test(url.hostname)) return undefined;
    return url.hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

const DEV_ORIGINS: Record<string, true> = {
  "http://localhost:3001": true,
  "http://127.0.0.1:3001": true,
};

/** 仅服务端调用：生产环境必须显式配置 SITE_ORIGIN，避免信任请求 Host / X-Forwarded-Host。 */
export function isTrustedSiteOrigin(origin: string) {
  const configured = process.env.SITE_ORIGIN?.trim();

  if (configured) {
    const url = new URL(configured);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("SITE_ORIGIN 必须是 http(s) 地址");
    }
    return origin === url.origin;
  }

  if (process.env.NODE_ENV !== "production") return Boolean(DEV_ORIGINS[origin]);
  throw new Error("生产环境必须配置 SITE_ORIGIN");
}
