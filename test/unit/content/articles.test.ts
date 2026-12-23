import { describe, expect, it } from "vitest";
import {
  PUBLIC_ARTICLE_COUNT,
  canReadArticle,
  formatArticleTitle,
  formatDate,
  isArticlePublic,
  type CourseArticle,
} from "@/lib/content/articles";
import type { SessionUser } from "@/lib/db/models";

function article(index: number): CourseArticle {
  return {
    id: `article-${index}`,
    slug: `article-${index}`,
    title: `${String(index).padStart(2, "0")}| 课程 | 标题`,
    summary: "",
    docUrl: `https://example.feishu.cn/docx/token-${index}`,
    publishedAt: Date.UTC(2026, 0, index + 1),
  };
}

const articles = [0, 1, 2, 3, 4].map(article);
const reader: SessionUser = { id: "reader", phone: "13900139000", role: "READER" };
const admin: SessionUser = { id: "admin", phone: "13800138000", role: "ADMIN" };

describe("isArticlePublic", () => {
  it("默认公开前 3 篇", () => {
    expect(PUBLIC_ARTICLE_COUNT).toBe(3);
    expect(articles.map((item) => isArticlePublic(item, articles))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it("逐篇设置覆盖默认规则", () => {
    const visibility = new Map([
      ["article-0", false],
      ["article-3", true],
    ]);
    expect(isArticlePublic(articles[0], articles, visibility)).toBe(false);
    expect(isArticlePublic(articles[1], articles, visibility)).toBe(true);
    expect(isArticlePublic(articles[3], articles, visibility)).toBe(true);
  });

  it("不在列表中的文章默认不公开", () => {
    expect(isArticlePublic(article(99), articles)).toBe(false);
  });
});

describe("canReadArticle", () => {
  it("匿名访客只能读公开文章", () => {
    expect(canReadArticle(articles[0], null, articles)).toBe(true);
    expect(canReadArticle(articles[2], null, articles)).toBe(true);
    expect(canReadArticle(articles[3], null, articles)).toBe(false);
  });

  it("白名单读者可以读所有文章", () => {
    expect(canReadArticle(articles[4], reader, articles)).toBe(true);
  });

  it("管理员可以读所有文章", () => {
    expect(canReadArticle(articles[4], admin, articles)).toBe(true);
  });

  it("读者也受逐篇设置为仅会员的影响", () => {
    const visibility = new Map([["article-0", false]]);
    expect(canReadArticle(articles[0], null, articles, visibility)).toBe(false);
    expect(canReadArticle(articles[0], reader, articles, visibility)).toBe(true);
  });
});

describe("formatArticleTitle", () => {
  it("去掉飞书标题序号和分隔符", () => {
    expect(formatArticleTitle("00| 课程开篇介绍")).toBe("课程开篇介绍");
    expect(formatArticleTitle("01| WorkBuddy | 介绍")).toBe("WorkBuddy 介绍");
  });

  it("没有序号时只整理分隔符", () => {
    expect(formatArticleTitle("WorkBuddy | 介绍")).toBe("WorkBuddy 介绍");
  });
});

describe("formatDate", () => {
  it("格式化毫秒时间戳", () => {
    expect(formatDate(new Date(2026, 10, 30).getTime())).toBe("2026/11/30");
  });

  it("0 和空值显示未发布", () => {
    expect(formatDate(0)).toBe("未发布");
    expect(formatDate(null)).toBe("未发布");
  });
});
