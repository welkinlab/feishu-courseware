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
