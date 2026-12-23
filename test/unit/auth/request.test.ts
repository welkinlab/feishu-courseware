import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

import { getClientIp } from "@/lib/auth/request";

function headerStore(values: Record<string, string>) {
  return {
    get(name: string) {
      return values[name] ?? null;
    },
  };
}

beforeEach(() => {
  vi.stubEnv("TRUST_PROXY", "false");
  vi.stubEnv("TRUST_PROXY_HEADER", "");
  headersMock.mockReset();
});

describe("getClientIp", () => {
  it("默认不信任代理头", async () => {
    headersMock.mockResolvedValue(headerStore({ "x-real-ip": "203.0.113.1" }));
    await expect(getClientIp()).resolves.toBeNull();
    expect(headersMock).not.toHaveBeenCalled();
  });

  it("信任代理时默认取 x-forwarded-for 的最后一跳并忽略未授权的 x-real-ip", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    headersMock.mockResolvedValue(
      headerStore({
        "x-real-ip": "203.0.113.1",
        "x-forwarded-for": "198.51.100.1, 203.0.113.9",
      }),
    );

    await expect(getClientIp()).resolves.toBe("203.0.113.9");
  });

  it("显式配置 TRUST_PROXY_HEADER=x-real-ip 时优先使用合法 x-real-ip", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    vi.stubEnv("TRUST_PROXY_HEADER", "x-real-ip");
    headersMock.mockResolvedValue(
      headerStore({
        "x-real-ip": "203.0.113.1",
        "x-forwarded-for": "198.51.100.1, 203.0.113.9",
      }),
    );

    await expect(getClientIp()).resolves.toBe("203.0.113.1");
  });

  it("x-real-ip 非法时回退到 x-forwarded-for 的最后一跳", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    vi.stubEnv("TRUST_PROXY_HEADER", "x-real-ip");
    headersMock.mockResolvedValue(
      headerStore({
        "x-real-ip": "not-an-ip",
        "x-forwarded-for": "198.51.100.1, 203.0.113.9",
      }),
    );

    await expect(getClientIp()).resolves.toBe("203.0.113.9");
  });

  it("转发链最后一项非法时返回 null", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    headersMock.mockResolvedValue(
      headerStore({ "x-forwarded-for": "203.0.113.9, not-an-ip" }),
    );

    await expect(getClientIp()).resolves.toBeNull();
  });

  it("没有代理头时返回 null", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    headersMock.mockResolvedValue(headerStore({}));

    await expect(getClientIp()).resolves.toBeNull();
  });
});
