// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { CourseArticle } from "@/lib/content/articles";
import type { SessionUser } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  user: null as SessionUser | null,
  articles: [] as CourseArticle[],
  visibility: new Map<string, boolean>(),
  createFeishuConfig: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));
vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/reader/article-doc-reader-lazy", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/components/reader/course-sidebar", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/components/auth/login-modal-host", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(async () => mocks.user),
}));
vi.mock("@/lib/content/feishu-articles", () => ({
  listPublishedArticles: vi.fn(async () => mocks.articles),
}));
vi.mock("@/lib/content/article-visibility", () => ({
  loadArticleVisibility: vi.fn(async () => mocks.visibility),
}));
vi.mock("@/lib/content/site-settings", () => ({
  loadSiteSettings: vi.fn(async () => ({
    siteName: "自定义课件站",
    siteSubtitle: "精品课程",
  })),
}));
vi.mock("@/lib/feishu/server", () => ({
  createFeishuConfig: mocks.createFeishuConfig,
}));

import ReaderPage from "@/app/page";

function article(index: number): CourseArticle {
  return {
    id: `article-${index}`,
    slug: `article-${index}`,
    title: `${String(index).padStart(2, "0")}| 文章 ${index}`,
    summary: `摘要 ${index}`,
    docUrl: `https://example.feishu.cn/docx/token-${index}`,
    publishedAt: Date.UTC(2026, 0, index + 1),
  };
}

async function renderPage(searchParams: Record<string, string> = {}) {
  const page = await ReaderPage({ searchParams: Promise.resolve(searchParams) });
  return render(page);
}

beforeEach(() => {
  mocks.user = null;
  mocks.articles = [0, 1, 2, 3, 4].map(article);
  mocks.visibility = new Map();
  mocks.redirect.mockClear();
  mocks.createFeishuConfig.mockReset();
  mocks.createFeishuConfig.mockResolvedValue({
    appId: "cli-test",
    timestamp: 1,
    nonceStr: "nonce",
    signature: "signature",
    url: "http://localhost:3001/",
    jsApiList: ["DocsComponent"],
  });
});

afterEach(cleanup);

describe("ReaderPage", () => {
  it("匿名访客可以阅读公开文章", async () => {
    await renderPage({ article: "article-0" });

    expect(screen.getByTestId("doc-reader")).toHaveTextContent("article-0:anon");
    expect(screen.getByTestId("sidebar")).toHaveTextContent("5:anon");
    expect(screen.getAllByText("自定义课件站").length).toBeGreaterThan(0);
    expect(screen.queryByText("会员课程")).not.toBeInTheDocument();
  });

  it("匿名访客看到受限文章的锁定页", async () => {
    await renderPage({ article: "article-3" });

    expect(screen.getByText("会员课程")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /登录后阅读/ })).toHaveAttribute(
      "href",
      "/?article=article-3&login=1",
    );
    expect(screen.queryByTestId("doc-reader")).not.toBeInTheDocument();
  });

  it("逐篇设置可以把默认公开文章改为仅会员", async () => {
    mocks.visibility = new Map([["article-0", false]]);

    await renderPage({ article: "article-0" });

    expect(screen.getByText("会员课程")).toBeInTheDocument();
    expect(screen.queryByTestId("doc-reader")).not.toBeInTheDocument();
  });

  it("登录读者可以阅读全部文章并显示手机号水印数据", async () => {
    mocks.user = { id: "reader", phone: "13900139000", role: "READER" };

    await renderPage({ article: "article-3" });

    expect(screen.getByTestId("doc-reader")).toHaveTextContent(
      "article-3:13900139000",
    );
    expect(screen.getByTestId("sidebar")).toHaveTextContent("5:13900139000");
  });

  it("登录弹窗带上当前文章和内部 next 参数", async () => {
    await renderPage({ article: "article-3", login: "1", next: "/?article=article-3" });

    expect(screen.getByTestId("login-modal-host")).toHaveTextContent(
      "true:/?article=article-3",
    );
    expect(screen.getByTestId("login-modal-host")).toHaveAttribute(
      "data-site-name",
      "自定义课件站",
    );
  });

  it("普通页面始终挂载登录宿主但不自动打开弹窗", async () => {
    await renderPage({ article: "article-0" });

    expect(screen.getByTestId("login-modal-host")).toHaveTextContent(
      "false:/?article=article-0",
    );
  });

  it("未知文章重定向到首页", async () => {
    await expect(
      ReaderPage({ searchParams: Promise.resolve({ article: "missing" }) }),
    ).rejects.toThrow("redirect:/");
  });

  it("已登录用户打开登录参数时直接跳转目标页", async () => {
    mocks.user = { id: "reader", phone: "13900139000", role: "READER" };

    await expect(
      ReaderPage({ searchParams: Promise.resolve({ login: "1" }) }),
    ).rejects.toThrow("redirect:/?article=article-0");
  });

  it("管理员没有 next 时回到当前文章", async () => {
    mocks.user = { id: "admin", phone: "13800138000", role: "ADMIN" };

    await expect(
      ReaderPage({ searchParams: Promise.resolve({ login: "1" }) }),
    ).rejects.toThrow("redirect:/?article=article-0");
  });

  it("管理员带 next 时跳转指定后台页面", async () => {
    mocks.user = { id: "admin", phone: "13800138000", role: "ADMIN" };

    await expect(
      ReaderPage({ searchParams: Promise.resolve({ login: "1", next: "/admin" }) }),
    ).rejects.toThrow("redirect:/admin");
  });

  it("非法 next 参数回退到当前文章", async () => {
    await renderPage({ article: "article-0", login: "1", next: "//evil.example" });

    expect(screen.getByTestId("login-modal-host")).toHaveTextContent(
      "true:/?article=article-0",
    );
  });

  it("可阅读文章在 SSR 生成并传递 initialConfig", async () => {
    await renderPage({ article: "article-0" });

    expect(mocks.createFeishuConfig).toHaveBeenCalledWith("http://localhost:3001/");
    expect(screen.getByTestId("doc-reader")).toHaveAttribute(
      "data-initial-config",
      "http://localhost:3001/|https://example.feishu.cn/docx/token-0",
    );
  });

  it("锁定文章不生成 initialConfig，也不挂载正文组件", async () => {
    await renderPage({ article: "article-3" });

    expect(mocks.createFeishuConfig).not.toHaveBeenCalled();
    expect(screen.queryByTestId("doc-reader")).not.toBeInTheDocument();
    expect(screen.getByText("会员课程")).toBeInTheDocument();
  });

  it("飞书签名失败时 SSR 仍正常渲染并回退客户端鉴权", async () => {
    mocks.createFeishuConfig.mockRejectedValueOnce(new Error("feishu unavailable"));

    await renderPage({ article: "article-0" });

    expect(screen.getByTestId("doc-reader")).not.toHaveAttribute("data-initial-config");
  });

  it("SITE_ORIGIN 未配置时不生成 initialConfig", async () => {
    vi.stubEnv("SITE_ORIGIN", "  ");

    await renderPage({ article: "article-0" });

    expect(mocks.createFeishuConfig).not.toHaveBeenCalled();
    expect(screen.getByTestId("doc-reader")).not.toHaveAttribute("data-initial-config");
  });

  it("配置 FEISHU_DOC_HOST 时输出清理后的 preconnect", async () => {
    vi.stubEnv("FEISHU_DOC_HOST", "https://Example.Feishu.cn/");

    await renderPage({ article: "article-0" });

    expect(
      document.querySelector('link[rel="preconnect"][href="https://example.feishu.cn"]'),
    ).not.toBeNull();
  });
});
