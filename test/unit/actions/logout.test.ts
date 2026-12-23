import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  destroySession: vi.fn(),
  recordAuditLog: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: mocks.getSessionUser,
  destroySession: mocks.destroySession,
}));
vi.mock("@/lib/db/audit-logs", () => ({
  recordAuditLog: mocks.recordAuditLog,
}));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import { logoutAction } from "@/actions/auth";

beforeEach(() => {
  mocks.getSessionUser.mockReset().mockResolvedValue({
    id: "user-1",
    phone: "13900139000",
    role: "READER",
  });
  mocks.destroySession.mockReset().mockResolvedValue(undefined);
  mocks.recordAuditLog.mockReset().mockResolvedValue(undefined);
  mocks.redirect.mockClear();
});

describe("logoutAction", () => {
  it("销毁会话、记录退出日志并跳转首页", async () => {
    await expect(logoutAction()).rejects.toThrow("redirect:/");

    expect(mocks.destroySession).toHaveBeenCalledTimes(1);
    expect(mocks.recordAuditLog).toHaveBeenCalledWith({
      actorId: "user-1",
      actorPhone: "13900139000",
      actorRole: "READER",
      action: "USER_LOGOUT",
      targetType: "USER",
      targetId: "user-1",
      targetLabel: "13900139000",
    });
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });

  it("未登录时直接退出跳转且不写日志", async () => {
    mocks.getSessionUser.mockResolvedValue(null);

    await expect(logoutAction()).rejects.toThrow("redirect:/");

    expect(mocks.destroySession).toHaveBeenCalledTimes(1);
    expect(mocks.recordAuditLog).not.toHaveBeenCalled();
  });
});
