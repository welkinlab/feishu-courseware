// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { CourseArticle } from "@/lib/content/articles";
import type { SessionUser } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  admin: { id: "admin", phone: "13800138000", role: "ADMIN" } as SessionUser,
  articles: [] as CourseArticle[],
  visibility: new Map<string, boolean>(),
  feed: { source: "wiki", count: 0, warning: undefined } as {
    source: "wiki" | "config";
    count: number;
    warning?: string;
  },
}));

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/admin/article-visibility-form", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: vi.fn(async () => mocks.admin),
}));
vi.mock("@/lib/content/feishu-articles", () => ({
  getArticleFeedInfo: vi.fn(() => mocks.feed),
  listPublishedArticles: vi.fn(async () => mocks.articles),
}));
vi.mock("@/lib/content/article-visibility", () => ({
  loadArticleVisibility: vi.fn(async () => mocks.visibility),
}));

import AdminArticlesPage from "@/app/admin/articles/page";

function article(index: number): CourseArticle {
  return {
    id: `article-${index}`,
    slug: `article-${index}`,
    title: `${String(index).padStart(2, "0")}| 文章 ${index}`,
    summary: "",
    docUrl: `https://example.feishu.cn/docx/token-${index}`,
    publishedAt: Date.UTC(2026, 0, index + 1),
  };
}

beforeEach(() => {
  mocks.articles = [0, 1, 2, 3].map(article);
  mocks.visibility = new Map([["article-3", true]]);
  mocks.feed = { source: "wiki", count: 4, warning: undefined };
});

afterEach(cleanup);

describe("AdminArticlesPage", () => {
  it("展示文章公开设置列表与公开统计", async () => {
    render(await AdminArticlesPage());

    expect(screen.getByText("文章公开设置")).toBeInTheDocument();
    expect(screen.getByText("公开 4 / 4 篇")).toBeInTheDocument();
    expect(screen.getByTestId("visibility-article-3")).toHaveTextContent("文章 3:true");
  });

  it("知识库权限失败时显示告警和授权链接", async () => {
    mocks.feed = {
      source: "config",
      count: 4,
      warning: "应用缺少知识库读取权限（wiki:wiki:readonly）",
    };
    render(await AdminArticlesPage());

    expect(screen.getByText("当前使用本地兜底列表")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "去开通知识库读取权限" }),
    ).toBeInTheDocument();
  });

  it("没有文章时显示空状态", async () => {
    mocks.articles = [];
    render(await AdminArticlesPage());

    expect(screen.getByText("暂无已发布文章")).toBeInTheDocument();
  });
});
