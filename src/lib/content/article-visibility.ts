import "server-only";
import { prisma } from "@/lib/db/prisma";
import type { ArticleVisibility } from "@/lib/content/articles";

/** 一次读出所有逐篇覆盖设置；没有记录的文章仍走默认前 3 篇规则。 */
export async function loadArticleVisibility(): Promise<ArticleVisibility> {
  const rows = await prisma.articleVisibility.findMany({
    select: { articleId: true, isPublic: true },
  });

  return new Map(rows.map((row) => [row.articleId, row.isPublic]));
}

/** 写入单篇文章的公开状态，存在则覆盖。 */
export async function saveArticleVisibility(articleId: string, isPublic: boolean) {
  const now = BigInt(Date.now());
  await prisma.articleVisibility.upsert({
    where: { articleId },
    create: { articleId, isPublic, updatedAt: now },
    update: { isPublic, updatedAt: now },
  });
}
