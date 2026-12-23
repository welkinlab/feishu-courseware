// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SidebarArticle } from "@/components/reader/course-sidebar";

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/auth/logout-button", async () => import("@/test/stubs/logout-button"));

import { CourseSidebar } from "@/components/reader/course-sidebar";

const articles: SidebarArticle[] = [
  {
    id: "article-1",
    slug: "article-1",
    title: "01| 公开文章",
    isPublic: true,
    lastModifiedAt: new Date(2026, 10, 30).getTime(),
  },
  {
    id: "article-2",
    slug: "article-2",
    title: "02| 会员文章",
    isPublic: false,
    lastModifiedAt: new Date(2026, 10, 29).getTime(),
  },
];

afterEach(cleanup);

describe("CourseSidebar", () => {
  it("匿名访客看到锁定链接，会员文章带上登录参数", () => {
    render(<CourseSidebar articles={articles} selectedId="article-1" user={null} />);

    expect(screen.getByText("公开文章")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /公开文章/ })).toHaveAttribute(
      "href",
      "/?article=article-1",
    );
    expect(screen.getByRole("link", { name: /会员文章/ })).toHaveAttribute(
      "href",
      "/?article=article-2&login=1",
    );
    expect(screen.getByRole("link", { name: /公开文章/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("读者看到脱敏手机号和登录状态", () => {
    render(
      <CourseSidebar
        articles={articles}
        user={{ phone: "13900139000", role: "READER" }}
      />,
    );

    expect(screen.getByText("139 **** 9000")).toBeInTheDocument();
    expect(screen.getByText("已登录")).toBeInTheDocument();
    expect(screen.getByTestId("logout")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "后台" })).not.toBeInTheDocument();
  });

  it("管理员额外看到后台入口", () => {
    render(
      <CourseSidebar
        articles={articles}
        user={{ phone: "13800138000", role: "ADMIN" }}
      />,
    );

    expect(screen.getByText("管理员")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "后台" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("支持按关键词实时搜索课程并清空搜索", async () => {
    const user = userEvent.setup();
    render(<CourseSidebar articles={articles} selectedId="article-1" user={null} />);

    const searchInput = screen.getByRole("searchbox", { name: "搜索课程" });
    await user.type(searchInput, "会员");

    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("会员文章")).toBeInTheDocument();
    expect(screen.queryByText("公开文章")).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, "不存在的课程");
    expect(screen.getByText("未找到相关课程")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "清空搜索" })[1]!);
    expect(screen.getByText("公开文章")).toBeInTheDocument();
    expect(screen.getByText("会员文章")).toBeInTheDocument();

    await user.type(searchInput, "会员");
    await user.keyboard("{Escape}");
    expect(searchInput).toHaveValue("");
  });
});
