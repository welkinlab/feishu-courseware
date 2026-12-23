// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/admin/article-visibility-form", async () =>
  import("@/test/stubs/components"),
);

import {
  ArticleVisibilityList,
  type AdminArticleItem,
} from "@/components/admin/article-visibility-list";

const items: AdminArticleItem[] = [
  {
    id: "a1",
    slug: "a1",
    displayTitle: "课程开篇介绍",
    summary: "导读摘要",
    publishedAt: Date.UTC(2026, 0, 1),
    isPublic: true,
    order: 1,
  },
  {
    id: "a2",
    slug: "a2",
    displayTitle: "WorkBuddy 高级实战",
    summary: "进阶内容",
    publishedAt: Date.UTC(2026, 0, 2),
    isPublic: false,
    order: 2,
  },
];

afterEach(cleanup);

describe("ArticleVisibilityList", () => {
  it("空数组时展示空态", () => {
    render(<ArticleVisibilityList articles={[]} />);
    expect(screen.getByText("暂无已发布文章")).toBeInTheDocument();
  });

  it("支持按状态分页筛选、按关键词搜索与重置筛选", async () => {
    const user = userEvent.setup();
    render(<ArticleVisibilityList articles={items} />);

    expect(screen.getByText("课程开篇介绍")).toBeInTheDocument();
    expect(screen.getByText("WorkBuddy 高级实战")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /公开/ }));
    expect(screen.getByText("课程开篇介绍")).toBeInTheDocument();
    expect(screen.queryByText("WorkBuddy 高级实战")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /会员/ }));
    expect(screen.getByText("WorkBuddy 高级实战")).toBeInTheDocument();
    expect(screen.queryByText("课程开篇介绍")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /全部/ }));
    const search = screen.getByRole("searchbox", { name: "搜索文章" });
    await user.type(search, "02");
    expect(screen.getByText("WorkBuddy 高级实战")).toBeInTheDocument();
    expect(screen.queryByText("课程开篇介绍")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "不存在的文章");
    expect(screen.getByText("没有符合条件的文章")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "重置筛选" }));
    expect(screen.getByText("课程开篇介绍")).toBeInTheDocument();
    expect(screen.getByText("WorkBuddy 高级实战")).toBeInTheDocument();
  });
});
