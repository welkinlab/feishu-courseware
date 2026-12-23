// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { UserRow } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  users: [] as UserRow[],
}));

vi.mock("@/components/admin/whitelist-forms", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: vi.fn(async () => ({
    id: "admin-1",
    phone: "13800138000",
    role: "ADMIN",
  })),
}));
vi.mock("@/lib/db/users", () => ({
  listUsers: vi.fn(async () => mocks.users),
}));

import WhitelistPage from "@/app/admin/whitelist/page";

function user(overrides: Partial<UserRow> & Pick<UserRow, "id" | "phone">): UserRow {
  return {
    role: "READER",
    disabled_at: null,
    expires_at: null,
    created_at: 0,
    updated_at: 0,
    last_login_at: null,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.users = [
    user({
      id: "admin-1",
      phone: "13800138000",
      role: "ADMIN",
      last_login_at: Date.UTC(2026, 10, 30),
    }),
    user({
      id: "reader-1",
      phone: "13900139000",
      expires_at: Date.now() + 86_400_000 * 30,
      last_login_at: Date.UTC(2026, 10, 29),
    }),
    user({
      id: "reader-2",
      phone: "13900139001",
      disabled_at: Date.UTC(2026, 10, 28),
    }),
  ];
});

afterEach(cleanup);

describe("WhitelistPage", () => {
  it("展示初始管理员、读者和停用状态", async () => {
    render(await WhitelistPage());

    expect(screen.getByText("手机号白名单")).toBeInTheDocument();
    expect(screen.getByText("共 3 个手机号")).toBeInTheDocument();
    expect(screen.getAllByText("13800138000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("初始管理员").length).toBeGreaterThan(0);
    expect(screen.getAllByText("读者").length).toBeGreaterThan(0);
    expect(screen.getAllByText("已停用").length).toBeGreaterThan(0);
    expect(screen.getAllByText("可登录").length).toBeGreaterThan(0);
    expect(screen.getByTestId("edit-reader-1")).toHaveTextContent("编辑");
    expect(screen.getByTestId("toggle-reader-1")).toHaveTextContent("false");
    expect(screen.getByTestId("toggle-reader-2")).toHaveTextContent("true");
  });

  it("初始管理员行受保护且不渲染停用操作", async () => {
    render(await WhitelistPage());

    expect(screen.queryByTestId("toggle-admin-1")).not.toBeInTheDocument();
    expect(screen.queryByTestId("edit-admin-1")).not.toBeInTheDocument();
    expect(screen.getByText("受保护")).toBeInTheDocument();
  });

  it("没有用户时显示空状态", async () => {
    mocks.users = [];
    render(await WhitelistPage());

    expect(screen.getByText("共 0 个手机号")).toBeInTheDocument();
    expect(screen.getByText("暂无白名单用户")).toBeInTheDocument();
  });
});
