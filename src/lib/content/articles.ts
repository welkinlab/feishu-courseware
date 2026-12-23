import type { SessionUser } from "@/lib/db/models";

export interface CourseArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  docUrl: string;
  publishedAt: number;
}

/** 无需登录即可阅读的文章数量（按配置顺序）。 */
export const PUBLIC_ARTICLE_COUNT = 3;

export type ArticleVisibility = ReadonlyMap<string, boolean>;

/**
 * 一次计算整份列表的公开状态，避免逐项调用 findIndex 形成 O(n²)。
 * 默认前 PUBLIC_ARTICLE_COUNT 篇公开；存在逐篇设置时以设置为准。
 */
export function buildArticleVisibility(
  articles: CourseArticle[],
  visibility?: ArticleVisibility,
): ReadonlyMap<string, boolean> {
  const result = new Map<string, boolean>();
  articles.forEach((article, index) => {
    result.set(
      article.id,
      visibility?.get(article.id) ?? index < PUBLIC_ARTICLE_COUNT,
    );
  });
  return result;
}

/** 默认前 PUBLIC_ARTICLE_COUNT 篇公开；存在逐篇设置时以设置为准。 */
export function isArticlePublic(
  article: CourseArticle,
  articles: CourseArticle[],
  visibility?: ArticleVisibility,
) {
  const override = visibility?.get(article.id);
  if (override !== undefined) return override;
  const index = articles.findIndex((item) => item.id === article.id);
  return index >= 0 && index < PUBLIC_ARTICLE_COUNT;
}

/**
 * 管理员始终可读；普通访客只能读公开文章；
 * 已登录的白名单读者可读全部文章。
 */
export function canReadArticle(
  article: CourseArticle,
  user: SessionUser | null,
  articles: CourseArticle[],
  visibility?: ArticleVisibility,
) {
  if (user?.role === "ADMIN") return true;
  if (isArticlePublic(article, articles, visibility)) return true;
  return Boolean(user);
}

/** 去掉飞书标题中的序号和分隔符，仅用于页面展示。 */
export function formatArticleTitle(title: string) {
  return title.replace(/^\d+\|\s*/, "").replace(/\s*\|\s*/g, " ");
}

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 将毫秒时间戳格式化为中文日期；0 或空值表示未发布。 */
export function formatDate(timestamp: number | null) {
  if (!timestamp) return "未发布";
  return dateFormatter.format(timestamp);
}
