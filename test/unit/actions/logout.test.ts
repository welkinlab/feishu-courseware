import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  destroySession: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  destroySession: mocks.destroySession,
}));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import { logoutAction } from "@/actions/auth";

beforeEach(() => {
  mocks.destroySession.mockReset().mockResolvedValue(undefined);
  mocks.redirect.mockClear();
});

describe("logoutAction", () => {
  it("销毁会话并跳转首页", async () => {
    await expect(logoutAction()).rejects.toThrow("redirect:/");

    expect(mocks.destroySession).toHaveBeenCalledTimes(1);
    expect(mocks.redirect).toHaveBeenCalledWith("/");
  });
});
