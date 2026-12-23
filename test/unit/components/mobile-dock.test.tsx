// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SidebarArticle } from "@/components/reader/course-sidebar";

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/components/auth/logout-button", async () =>
  import("@/test/stubs/components"),
);

import {
  MobileDock,
  OUTLINE_CHANGE_EVENT,
  OUTLINE_JUMP_EVENT,
} from "@/components/reader/mobile-dock";

const articles: SidebarArticle[] = [
  {
    id: "article-1",
    slug: "article-1",
    title: "01| 公开文章",
    isPublic: true,
    lastModifiedAt: Date.UTC(2026, 10, 30),
  },
];

afterEach(cleanup);

describe("MobileDock", () => {
  it("打开底部课程目录面板并可关闭", async () => {
    const user = userEvent.setup();
    render(
      <MobileDock
        articles={articles}
        selectedId="article-1"
        articleSlug="article-1"
        user={null}
      />,
    );

    await user.click(screen.getByRole("button", { name: "目录" }));
    expect(screen.getByRole("dialog", { name: "课程目录面板" })).toBeInTheDocument();
    expect(screen.getByText("公开文章")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "关闭导航面板" }));
    expect(screen.queryByRole("dialog", { name: "课程目录面板" })).not.toBeInTheDocument();
  });

  it("接收到章节事件后展示当前章节按钮，并支持点击跳转", async () => {
    const user = userEvent.setup();
    const jumpSpy = vi.fn();
    window.addEventListener(OUTLINE_JUMP_EVENT, jumpSpy);

    render(
      <MobileDock
        articles={articles}
        selectedId="article-1"
        articleSlug="article-1"
        user={null}
      />,
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent(OUTLINE_CHANGE_EVENT, {
          detail: {
            articleSlug: "article-1",
            headings: [
              { anchor: "intro", text: "章节大纲", indentLevel: 1 },
              { anchor: "install", text: "安装步骤", indentLevel: 2 },
            ],
          },
        }),
      );
    });

    await user.click(screen.getByRole("button", { name: "章节大纲" }));
    expect(screen.getByRole("dialog", { name: "本文目录面板" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "安装步骤" }));
    expect(jumpSpy).toHaveBeenCalledTimes(1);
    const detail = (jumpSpy.mock.calls[0]?.[0] as CustomEvent).detail;
    expect(detail).toEqual({ articleSlug: "article-1", anchor: "install" });
    expect(screen.queryByRole("dialog", { name: "本文目录面板" })).not.toBeInTheDocument();

    window.removeEventListener(OUTLINE_JUMP_EVENT, jumpSpy);
  });
});
