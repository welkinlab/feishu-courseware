import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDatabase } from "@/test/db";
import {
  loadArticleVisibility,
  saveArticleVisibility,
} from "@/lib/content/article-visibility";

beforeEach(async () => {
  await resetDatabase();
});

describe("article visibility persistence", () => {
  it("没有记录时返回空 Map", async () => {
    const visibility = await loadArticleVisibility();
    expect(visibility.size).toBe(0);
  });

  it("写入后可以读回公开状态", async () => {
    await saveArticleVisibility("article-1", true);
    await saveArticleVisibility("article-2", false);

    const visibility = await loadArticleVisibility();
    expect(visibility.get("article-1")).toBe(true);
    expect(visibility.get("article-2")).toBe(false);
  });

  it("同一文章重复写入是更新而不是新增", async () => {
    await saveArticleVisibility("article-1", true);
    const first = await prisma.articleVisibility.findUnique({
      where: { articleId: "article-1" },
    });

    await saveArticleVisibility("article-1", false);
    const rows = await prisma.articleVisibility.findMany();
    const second = rows[0];

    expect(rows).toHaveLength(1);
    expect(second?.isPublic).toBe(false);
    expect(second?.updatedAt).toBeGreaterThanOrEqual(first?.updatedAt ?? BigInt(0));
  });
});
