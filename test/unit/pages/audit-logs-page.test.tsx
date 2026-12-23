// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { AuditLogRow } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  logs: [] as AuditLogRow[],
  totalCount: 0,
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdmin: vi.fn(async () => ({
    id: "admin-1",
    phone: "13800138000",
    role: "ADMIN",
  })),
}));
vi.mock("@/lib/db/audit-logs", () => ({
  listAuditLogs: vi.fn(async () => mocks.logs),
  countAuditLogs: vi.fn(async () => mocks.totalCount),
}));

import AuditLogsPage from "@/app/admin/logs/page";

beforeEach(() => {
  mocks.logs = [
    {
      id: "log-1",
      actor_id: "admin-1",
      actor_phone: "13800138000",
      actor_role: "ADMIN",
      action: "WHITELIST_UPDATE_ROLE",
      target_type: "USER",
      target_id: "u-2",
      target_label: "13900139002",
      detail: { from: "READER", to: "ADMIN" },
      created_at: Date.UTC(2026, 11, 24, 2, 0),
    },
  ];
  mocks.totalCount = 1;
});

afterEach(cleanup);

describe("AuditLogsPage", () => {
  it("渲染操作日志标题、统计与记录列表", async () => {
    render(await AuditLogsPage());

    expect(screen.getByText("操作日志")).toBeInTheDocument();
    expect(screen.getByText("累计 1 条")).toBeInTheDocument();
    expect(screen.getByText("变更角色")).toBeInTheDocument();
    expect(screen.getByText("读者 → 管理员")).toBeInTheDocument();
  });
});
