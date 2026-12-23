// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { CourseArticle } from "@/lib/content/articles";
import type { AuditLogRow, SessionUser } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  admin: { id: "admin", phone: "13800138000", role: "ADMIN" } as SessionUser,
  readers: 0,
  articles: [] as CourseArticle[],
  visibility: new Map<string, boolean>(),
  siteSettings: { siteName: "飞书实战课件", siteSubtitle: "实战课程" },
  logs: [] as AuditLogRow[],
  feed: { source: "config", count: 0, warning: undefined } as {
    source: "wiki" | "config";
    count: number;
    warning?: string;
  },
}));

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/admin/site-settings-form", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/components/admin/whitelist-forms", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: vi.fn(async () => mocks.admin),
}));
vi.mock("@/lib/db/users", () => ({
  countActiveReaders: vi.fn(async () => mocks.readers),
}));
vi.mock("@/lib/db/audit-logs", () => ({
  listAuditLogs: vi.fn(async () => mocks.logs),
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
  mocks.logs = [
    {
      id: "log-1",
      actor_id: "admin",
      actor_phone: "13800138000",
      actor_role: "ADMIN",
      action: "WHITELIST_ADD",
      target_type: "USER",
      target_id: "u-1",
      target_label: "13900139000",
      detail: { role: "READER", expiresAt: null },
      created_at: Date.UTC(2026, 11, 24, 2, 0),
    },
  ];
});

afterEach(cleanup);

describe("AdminPage", () => {
  it("展示统计指标、站点设置入口和最近操作动态", async () => {
    await renderPage();

    expect(screen.getByText("后台概览")).toBeInTheDocument();
    expect(screen.getByText("课程文章")).toBeInTheDocument();
    expect(screen.getByText("可访问用户")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("站点信息")).toBeInTheDocument();
    expect(screen.getByText("飞书实战课件")).toBeInTheDocument();
    expect(screen.getByText("实战课程")).toBeInTheDocument();
    expect(screen.getByTestId("site-settings-form")).toHaveTextContent(
      "飞书实战课件:实战课程",
    );
    expect(screen.getByText("最近操作")).toBeInTheDocument();
    expect(screen.getByText("新增用户")).toBeInTheDocument();
    expect(screen.getByText("13900139000")).toBeInTheDocument();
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

  it("没有操作记录时显示空状态", async () => {
    mocks.logs = [];
    await renderPage();

    expect(screen.getByText("暂无操作记录")).toBeInTheDocument();
  });
});
