// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/link", async () => import("@/test/stubs/next-link"));

import { ArticleNav } from "@/components/reader/article-nav";
import { ReaderFooter } from "@/components/reader/reader-footer";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ReaderFooter", () => {
  const sampleFeatured = [
    { id: "a1", title: "01| 开篇导读", href: "/?article=a1" },
    { id: "a2", title: "02| 视觉节奏", href: "/?article=a2" },
    { id: "a3", title: "03| 动效细节", href: "/?article=a3" },
    { id: "a4", title: "04| 排版与留白", href: "/?article=a4" },
    { id: "a5", title: "05| 超出上限不显示", href: "/?article=a5" },
  ];

  it("匿名访客渲染站点信息、最多 4 篇公开课程与登录入口", () => {
    render(
      <ReaderFooter
        siteName="个人课件站"
        siteSubtitle="系统化实战专栏"
        featuredArticles={sampleFeatured}
        user={null}
        loginHref="/?article=a1&login=1"
      />,
    );

    expect(screen.getByRole("link", { name: "个人课件站" })).toHaveAttribute("href", "/");
    expect(screen.getByText("系统化实战专栏")).toBeInTheDocument();
    expect(screen.getByText("公开课程")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "开篇导读" })).toHaveAttribute("href", "/?article=a1");
    expect(screen.getByRole("link", { name: "排版与留白" })).toHaveAttribute("href", "/?article=a4");
    expect(screen.queryByRole("link", { name: "超出上限不显示" })).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: "返回首页" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "登录" })).toHaveAttribute("href", "/?article=a1&login=1");
    expect(screen.queryByRole("link", { name: "管理后台" })).not.toBeInTheDocument();
    expect(screen.getByText(`© ${new Date().getFullYear()} 个人课件站`)).toBeInTheDocument();
  });

  it("管理员显示管理后台并隐藏登录按钮", () => {
    render(
      <ReaderFooter
        siteName="个人课件站"
        featuredArticles={[]}
        user={{ phone: "13800138000", role: "ADMIN" }}
        loginHref="/?login=1"
      />,
    );

    expect(screen.queryByText("公开课程")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "登录" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "管理后台" })).toHaveAttribute("href", "/admin");
  });

  it("普通已登录读者隐藏登录与管理后台入口", () => {
    render(
      <ReaderFooter
        siteName="个人课件站"
        user={{ phone: "13900139000", role: "READER" }}
        loginHref="/?login=1"
      />,
    );

    expect(screen.getByRole("link", { name: "返回首页" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "登录" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "管理后台" })).not.toBeInTheDocument();
  });
});

describe("ArticleNav", () => {
  it("无进度无动作且无前后篇时返回 null", () => {
    const { container } = render(<ArticleNav />);
    expect(container.firstChild).toBeNull();
  });

  it("点击回到顶部原地平滑滚动且不触发页面重新渲染", () => {
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo;

    render(
      <ArticleNav
        currentIndex={2}
        total={26}
        isPublic={true}
        loginHref="/?article=a3&login=1"
        userRole={null}
        previous={{ title: "02| 上一篇标题", href: "/?article=a2", locked: false }}
        next={{ title: "04| 下一篇会员内容", href: "/?article=a4&login=1", locked: true }}
      />,
    );

    expect(screen.getByText("03 / 26")).toBeInTheDocument();
    expect(screen.getByText("公开")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "回到顶部" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    expect(screen.getByRole("link", { name: "登录解锁全部" })).toHaveAttribute(
      "href",
      "/?article=a3&login=1",
    );
    expect(screen.getByRole("link", { name: /上一篇标题/ })).toHaveAttribute("href", "/?article=a2");
    expect(screen.getByRole("link", { name: /下一篇会员内容/ })).toHaveAttribute(
      "href",
      "/?article=a4&login=1",
    );
  });

  it("管理员渲染管理后台与会员标签，不显示登录解锁全部", () => {
    render(
      <ArticleNav
        currentIndex={0}
        total={10}
        isPublic={false}
        loginHref="/?article=a1&login=1"
        userRole="ADMIN"
        next={{ title: "02| 第二篇", href: "/?article=a2", locked: false }}
      />,
    );

    expect(screen.getByText("01 / 10")).toBeInTheDocument();
    expect(screen.getByText("会员")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "管理后台" })).toHaveAttribute("href", "/admin");
    expect(screen.queryByRole("link", { name: "登录解锁全部" })).not.toBeInTheDocument();
  });

  it("仅传上一篇（含锁定态）且无进度时只渲染前后篇导航", () => {
    render(
      <ArticleNav
        previous={{ title: "01| 锁定上一篇", href: "/?article=a1&login=1", locked: true }}
      />,
    );

    expect(screen.getByRole("navigation", { name: "前后篇导航" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /锁定上一篇/ })).toHaveAttribute(
      "href",
      "/?article=a1&login=1",
    );
  });
});
