// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("@/actions/auth", () => ({
  logoutAction: vi.fn(),
}));

import { UserMenu } from "@/components/auth/user-menu";

afterEach(cleanup);

describe("UserMenu", () => {
  it("普通会员点击右上角胶囊可展开个人中心并看到退出入口", async () => {
    const user = userEvent.setup();
    render(<UserMenu user={{ phone: "13900139000", role: "READER" }} />);

    const trigger = screen.getByRole("button", { name: "个人中心" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("139 **** 9000")).toBeInTheDocument();

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "个人中心菜单" })).toBeInTheDocument();
    expect(screen.getByText("会员")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "退出" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "管理后台" })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("管理员展开个人中心后可见管理后台与白名单入口，点击外部自动收起", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">外部区域</button>
        <UserMenu user={{ phone: "13800138000", role: "ADMIN" }} />
      </div>,
    );

    await user.click(screen.getByRole("button", { name: "个人中心" }));

    expect(screen.getByText("管理员")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "管理后台" })).toHaveAttribute("href", "/admin");
    expect(screen.getByRole("menuitem", { name: "文章公开设置" })).toHaveAttribute(
      "href",
      "/admin/articles",
    );
    expect(screen.getByRole("menuitem", { name: "白名单管理" })).toHaveAttribute(
      "href",
      "/admin/whitelist",
    );
    expect(screen.getByRole("menuitem", { name: "操作日志" })).toHaveAttribute(
      "href",
      "/admin/logs",
    );

    await user.click(screen.getByRole("menuitem", { name: "文章公开设置" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "个人中心" }));
    fireEvent.mouseDown(screen.getByRole("button", { name: "外部区域" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
