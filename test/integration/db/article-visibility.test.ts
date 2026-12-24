import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma, resetDatabase } from "@/test/db";
import {
  loadArticleVisibility,
  resetArticleVisibilityCacheForTests,
  saveArticleVisibility,
} from "@/lib/content/article-visibility";

beforeEach(async () => {
  resetArticleVisibilityCacheForTests();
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

  it("load 命中缓存，save 立即失效，TTL 过期后重新读取数据库", async () => {
    const base = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(base);

    await saveArticleVisibility("article-1", true);
    expect((await loadArticleVisibility()).get("article-1")).toBe(true);

    await prisma.articleVisibility.update({
      where: { articleId: "article-1" },
      data: { isPublic: false },
    });
    expect((await loadArticleVisibility()).get("article-1")).toBe(true);

    await saveArticleVisibility("article-1", false);
    expect((await loadArticleVisibility()).get("article-1")).toBe(false);

    await prisma.articleVisibility.update({
      where: { articleId: "article-1" },
      data: { isPublic: true },
    });
    expect((await loadArticleVisibility()).get("article-1")).toBe(false);

    vi.mocked(Date.now).mockReturnValue(base + 61_000);
    expect((await loadArticleVisibility()).get("article-1")).toBe(true);
  });
});
