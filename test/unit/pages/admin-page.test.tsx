// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { CourseArticle } from "@/lib/content/articles";
import type { SessionUser } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  admin: { id: "admin", phone: "13800138000", role: "ADMIN" } as SessionUser,
  readers: 0,
  articles: [] as CourseArticle[],
  visibility: new Map<string, boolean>(),
  siteSettings: { siteName: "飞书实战课件", siteSubtitle: "实战课程" },
  feed: { source: "config", count: 0, warning: undefined } as {
    source: "wiki" | "config";
    count: number;
    warning?: string;
  },
}));

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/admin/article-visibility-form", async () =>
  import("@/test/stubs/article-visibility-form"),
);
vi.mock("@/components/admin/site-settings-form", async () =>
  import("@/test/stubs/site-settings-form"),
);
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: vi.fn(async () => mocks.admin),
}));
vi.mock("@/lib/db/users", () => ({
  countActiveReaders: vi.fn(async () => mocks.readers),
}));
vi.mock("@/lib/content/feishu-articles", () => ({
  getArticleFeedInfo: vi.fn(() => mocks.feed),
  listPublishedArticles: vi.fn(async () => mocks.articles),
}));
vi.mock("@/lib/content/article-visibility", () => ({
  loadArticleVisibility: vi.fn(async () => mocks.visibility),
}));
vi.mock("@/lib/content/site-settings", () => ({
  loadSiteSettings: vi.fn(async () => mocks.siteSettings),
}));

import AdminPage from "@/app/admin/page";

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

async function renderPage() {
  render(await AdminPage());
}

beforeEach(() => {
  mocks.readers = 7;
  mocks.articles = [0, 1, 2, 3].map(article);
  mocks.visibility = new Map([["article-3", true]]);
  mocks.feed = { source: "wiki", count: 4, warning: undefined };
});

afterEach(cleanup);

describe("AdminPage", () => {
  it("展示统计、文章列表和逐篇公开状态", async () => {
    await renderPage();

    expect(screen.getByText("后台概览")).toBeInTheDocument();
    expect(screen.getByText("课程文章")).toBeInTheDocument();
    expect(screen.getByText("可访问用户")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByTestId("site-settings-form")).toHaveTextContent(
      "飞书实战课件:实战课程",
    );
    expect(screen.getByTestId("visibility-article-3")).toHaveTextContent(
      "文章 3:true",
    );
    expect(screen.queryByText("当前使用本地兜底列表")).not.toBeInTheDocument();
  });

  it("知识库权限失败时显示告警和授权链接", async () => {
    mocks.feed = {
      source: "config",
      count: 4,
      warning: "应用缺少知识库读取权限（wiki:wiki:readonly）",
    };
    await renderPage();

    expect(screen.getByText("当前使用本地兜底列表")).toBeInTheDocument();
    const permissionLink = screen.getByRole("link", {
      name: "去开通知识库读取权限",
    });
    expect(permissionLink).toHaveAttribute(
      "href",
      "https://open.feishu.cn/app/test-app-id/auth?q=wiki:wiki:readonly&op_from=openapi&token_type=tenant",
    );
  });

  it("没有文章时显示空状态", async () => {
    mocks.articles = [];
    mocks.feed = { source: "wiki", count: 0 };
    await renderPage();

    expect(screen.getByText("暂无已发布文章")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(2);
  });

  it("逐篇设置覆盖默认公开数量", async () => {
    mocks.articles = [0, 1, 2, 3].map(article);
    mocks.visibility = new Map([
      ["article-0", false],
      ["article-3", true],
    ]);
    await renderPage();

    expect(screen.getByText("公开阅读")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
