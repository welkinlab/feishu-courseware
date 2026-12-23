// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuditLogTable } from "@/components/admin/audit-log-table";
import type { AuditLogRow } from "@/lib/db/models";

const logs: AuditLogRow[] = [
  {
    id: "log-1",
    actor_id: "admin-1",
    actor_phone: "13800138000",
    actor_role: "ADMIN",
    action: "WHITELIST_CHANGE_PHONE",
    target_type: "USER",
    target_id: "u-1",
    target_label: "13900139999",
    detail: { from: "13900139000", to: "13900139999" },
    created_at: Date.UTC(2026, 11, 24, 2, 0),
  },
  {
    id: "log-2",
    actor_id: "admin-1",
    actor_phone: "13800138000",
    actor_role: "ADMIN",
    action: "ARTICLE_VISIBILITY_CHANGE",
    target_type: "ARTICLE",
    target_id: "a-1",
    target_label: "01 | 课程介绍",
    detail: { isPublic: true },
    created_at: Date.UTC(2026, 11, 24, 1, 30),
  },
  {
    id: "log-3",
    actor_id: "u-1",
    actor_phone: "13900139999",
    actor_role: "READER",
    action: "USER_LOGIN",
    target_type: "USER",
    target_id: "u-1",
    target_label: "13900139999",
    detail: { ip: "127.0.0.1" },
    created_at: Date.UTC(2026, 11, 24, 1, 0),
  },
];

afterEach(cleanup);

describe("AuditLogTable", () => {
  it("支持按类别筛选、关键词搜索和重置筛选", async () => {
    const user = userEvent.setup();
    render(<AuditLogTable logs={logs} />);

    expect(screen.getByText("变更手机号")).toBeInTheDocument();
    expect(screen.getByText("13900139000 → 13900139999")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /登录退出/ }));
    expect(screen.getByText("用户登录")).toBeInTheDocument();
    expect(screen.queryByText("变更手机号")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /站点与文章/ }));
    expect(screen.getByText("设为公开")).toBeInTheDocument();
    expect(screen.queryByText("用户登录")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /全部/ }));
    const search = screen.getByRole("searchbox", { name: "搜索操作日志" });
    await user.type(search, "课程介绍");
    expect(screen.getByText("文章权限")).toBeInTheDocument();
    expect(screen.queryByText("变更手机号")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "不存在的记录");
    expect(screen.getByText("没有匹配的日志记录")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "重置筛选" }));
    expect(screen.getByText("变更手机号")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "13900139999" }));
    expect(search).toHaveValue("13900139999");
    expect(screen.getByText("用户登录")).toBeInTheDocument();
  });

  it("空日志列表显示空状态", () => {
    render(<AuditLogTable logs={[]} />);
    expect(screen.getByText("暂无操作日志")).toBeInTheDocument();
  });

  it("超过 25 条记录时支持上一页/下一页翻页与清空搜索", async () => {
    const user = userEvent.setup();
    const manyLogs: AuditLogRow[] = Array.from({ length: 27 }, (_, index) => ({
      id: `log-${index + 1}`,
      actor_id: "admin-1",
      actor_phone: "13800138000",
      actor_role: "ADMIN",
      action: "WHITELIST_ADD",
      target_type: "USER",
      target_id: `u-${index + 1}`,
      target_label: `1390000${String(index + 1).padStart(4, "0")}`,
      detail: { role: "READER", expiresAt: null },
      created_at: Date.UTC(2026, 11, 24, 2, 0) - index * 1000,
    }));

    render(<AuditLogTable logs={manyLogs} />);
    expect(screen.getByText("第 1 / 2 页 · 共 27 条")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "下一页" }));
    expect(screen.getByText("第 2 / 2 页 · 共 27 条")).toBeInTheDocument();
    expect(screen.getByText("13900000027")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "上一页" }));
    expect(screen.getByText("第 1 / 2 页 · 共 27 条")).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: "搜索操作日志" });
    await user.type(search, "13900000027");
    await user.click(screen.getByRole("button", { name: "清空日志搜索" }));
    expect(search).toHaveValue("");
  });
});
