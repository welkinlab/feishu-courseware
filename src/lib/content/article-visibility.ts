import "server-only";
import { prisma } from "@/lib/db/prisma";
import type { ArticleVisibility } from "@/lib/content/articles";

const VISIBILITY_CACHE_TTL_MS = 60_000;

let visibilityCache: { value: Map<string, boolean>; expiresAt: number } | null = null;
let visibilityInflight: Promise<Map<string, boolean>> | null = null;
let visibilityVersion = 0;

/** 仅供测试清空进程内文章可见性缓存。 */
export function resetArticleVisibilityCacheForTests() {
  visibilityVersion += 1;
  visibilityCache = null;
  visibilityInflight = null;
}

async function fetchArticleVisibility() {
  const rows = await prisma.articleVisibility.findMany({
    select: { articleId: true, isPublic: true },
  });

  return new Map(rows.map((row) => [row.articleId, row.isPublic]));
}

/** 一次读出所有逐篇覆盖设置；没有记录的文章仍走默认前 3 篇规则。 */
export async function loadArticleVisibility(): Promise<ArticleVisibility> {
  if (visibilityCache && visibilityCache.expiresAt > Date.now()) {
    return new Map(visibilityCache.value);
  }
  if (visibilityInflight) return visibilityInflight;

  const version = visibilityVersion;
  const request = fetchArticleVisibility()
    .then((value) => {
      if (version === visibilityVersion) {
        visibilityCache = { value, expiresAt: Date.now() + VISIBILITY_CACHE_TTL_MS };
      }
      return new Map(value);
    })
    .finally(() => {
      if (visibilityInflight === request) visibilityInflight = null;
    });
  visibilityInflight = request;
  return request;
}

/** 写入单篇文章的公开状态，存在则覆盖。 */
export async function saveArticleVisibility(articleId: string, isPublic: boolean) {
  const now = BigInt(Date.now());
  await prisma.articleVisibility.upsert({
    where: { articleId },
    create: { articleId, isPublic, updatedAt: now },
    update: { isPublic, updatedAt: now },
  });

  visibilityVersion += 1;
  visibilityCache = null;
  visibilityInflight = null;
}
