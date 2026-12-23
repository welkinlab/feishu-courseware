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
});
