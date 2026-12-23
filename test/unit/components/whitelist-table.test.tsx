// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UserRow } from "@/lib/db/models";

vi.mock("@/components/admin/whitelist-forms", async () =>
  import("@/test/stubs/components"),
);

import { WhitelistTable } from "@/components/admin/whitelist-table";

const NOW = Date.UTC(2026, 11, 24);

const users: UserRow[] = [
  {
    id: "admin-1",
    phone: "13800138000",
    role: "ADMIN",
    disabled_at: null,
    expires_at: null,
    created_at: 0,
    updated_at: 0,
    last_login_at: Date.UTC(2026, 10, 30),
  },
  {
    id: "reader-1",
    phone: "13900139000",
    role: "READER",
    disabled_at: null,
    expires_at: Date.UTC(2029, 11, 24),
    created_at: 0,
    updated_at: 0,
    last_login_at: Date.UTC(2026, 10, 29),
  },
  {
    id: "reader-expired",
    phone: "13900139002",
    role: "READER",
    disabled_at: null,
    expires_at: Date.UTC(2025, 0, 1),
    created_at: 0,
    updated_at: 0,
    last_login_at: null,
  },
  {
    id: "reader-2",
    phone: "13900139001",
    role: "READER",
    disabled_at: Date.UTC(2026, 10, 28),
    expires_at: Date.UTC(2029, 11, 24),
    created_at: 0,
    updated_at: 0,
    last_login_at: null,
  },
];

afterEach(cleanup);

describe("WhitelistTable", () => {
  it("支持按状态（含已过期）筛选、搜索手机号、重置筛选以及一键复制手机号", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(
      <WhitelistTable
        users={users}
        currentAdminId="admin-1"
        initialAdminPhone="13800138000"
        nowTimestamp={NOW}
      />,
    );

    await user.click(screen.getByRole("tab", { name: /已过期/ }));
    expect(screen.getByText("13900139002")).toBeInTheDocument();
    expect(screen.queryByText("13900139000")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /已停用/ }));
    expect(screen.getByText("13900139001")).toBeInTheDocument();
    expect(screen.queryByText("13900139000")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /可登录/ }));
    expect(screen.getByText("13900139000")).toBeInTheDocument();
    expect(screen.queryByText("13900139001")).not.toBeInTheDocument();
    expect(screen.queryByText("13900139002")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /全部/ }));
    const search = screen.getByRole("searchbox", { name: "搜索白名单手机号" });
    await user.type(search, "13900139000");
    expect(screen.getByText("13900139000")).toBeInTheDocument();
    expect(screen.queryByText("13800138000")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "复制手机号 13900139000" }));
    expect(writeText).toHaveBeenCalledWith("13900139000");

    await user.clear(search);
    await user.type(search, "19999999999");
    expect(screen.getByText("没有匹配的手机号")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "重置筛选" }));
    expect(screen.getByText("13800138000")).toBeInTheDocument();
  });
});
