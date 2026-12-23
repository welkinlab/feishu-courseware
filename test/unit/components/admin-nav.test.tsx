// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const { pathname } = vi.hoisted(() => ({ pathname: { value: "/admin" } }));

vi.mock("next/link", async () => import("@/test/stubs/next-link"));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value,
}));

import { AdminNav } from "@/components/admin/admin-nav";

afterEach(cleanup);

describe("AdminNav", () => {
  it("在概览页高亮概览", () => {
    pathname.value = "/admin";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: /概览/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /手机号白名单/ })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("在白名单页高亮白名单", () => {
    pathname.value = "/admin/whitelist";
    render(<AdminNav />);

    expect(screen.getByRole("link", { name: /手机号白名单/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /概览/ })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("在文章公开设置页高亮文章公开设置", () => {
    pathname.value = "/admin/articles";
    render(<AdminNav articleCount={26} />);

    const articlesLink = screen.getByRole("link", { name: /文章公开设置/ });
    expect(articlesLink).toHaveAttribute("aria-current", "page");
    expect(articlesLink).toHaveTextContent("26");
  });

  it("在操作日志页高亮操作日志", () => {
    pathname.value = "/admin/logs";
    render(<AdminNav logCount={12} />);

    const logsLink = screen.getByRole("link", { name: /操作日志/ });
    expect(logsLink).toHaveAttribute("aria-current", "page");
    expect(logsLink).toHaveTextContent("12");
  });
});
