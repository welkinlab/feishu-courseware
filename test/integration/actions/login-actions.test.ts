import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getClientIp: vi.fn(),
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
}));

vi.mock("@/lib/auth/request", () => ({
  getClientIp: mocks.getClientIp,
}));
vi.mock("@/lib/auth/otp", () => ({
  requestOtp: mocks.requestOtp,
  verifyOtp: mocks.verifyOtp,
}));

import {
  requestCodeAction,
  verifyCodeAction,
} from "@/actions/auth";

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  mocks.getClientIp.mockReset().mockResolvedValue("203.0.113.9");
  mocks.requestOtp.mockReset();
  mocks.verifyOtp.mockReset();
});

describe("requestCodeAction", () => {
  it("把手机号和可信 IP 传给 OTP 层，并保留演示验证码", async () => {
    mocks.requestOtp.mockResolvedValue({
      ok: true,
      message: "验证码已生成",
      demoCode: "123456",
    });

    const result = await requestCodeAction({}, formData({ phone: "13900139000" }));

    expect(mocks.requestOtp).toHaveBeenCalledWith("13900139000", "203.0.113.9");
    expect(result).toEqual({
      ok: true,
      error: undefined,
      message: "验证码已生成",
      demoCode: "123456",
    });
  });

  it("失败时只返回错误，不返回成功提示", async () => {
    mocks.requestOtp.mockResolvedValue({
      ok: false,
      message: "发送过于频繁，请稍后再试",
    });

    const result = await requestCodeAction({}, formData({ phone: "13900139000" }));

    expect(result).toEqual({
      ok: false,
      error: "发送过于频繁，请稍后再试",
      message: undefined,
      demoCode: undefined,
    });
  });

  it("缺少手机号时传空字符串", async () => {
    mocks.requestOtp.mockResolvedValue({ ok: false, message: "请输入有效的手机号" });

    await requestCodeAction({}, formData({}));

    expect(mocks.requestOtp).toHaveBeenCalledWith("", "203.0.113.9");
  });
});

describe("verifyCodeAction", () => {
  it("验证失败时返回统一错误", async () => {
    mocks.verifyOtp.mockResolvedValue(null);

    const result = await verifyCodeAction(
      {},
      formData({ phone: "13900139000", code: "000000", next: "/" }),
    );

    expect(result).toEqual({
      error: "验证码错误、已过期，或该手机号暂无访问权限",
    });
  });

  it("读者尝试进入后台时回退首页", async () => {
    mocks.verifyOtp.mockResolvedValue({
      id: "reader",
      phone: "13900139000",
      role: "READER",
    });

    const result = await verifyCodeAction(
      {},
      formData({ phone: "13900139000", code: "123456", next: "/admin" }),
    );

    expect(result).toEqual({ ok: true, next: "/" });
  });

  it("管理员可以跳转后台", async () => {
    mocks.verifyOtp.mockResolvedValue({
      id: "admin",
      phone: "13800138000",
      role: "ADMIN",
    });

    const result = await verifyCodeAction(
      {},
      formData({ phone: "13800138000", code: "123456", next: "/admin" }),
    );

    expect(result).toEqual({ ok: true, next: "/admin" });
  });

  it("恶意外部跳转被清洗", async () => {
    mocks.verifyOtp.mockResolvedValue({
      id: "admin",
      phone: "13800138000",
      role: "ADMIN",
    });

    const result = await verifyCodeAction(
      {},
      formData({ phone: "13800138000", code: "123456", next: "//evil.example" }),
    );

    expect(result).toEqual({ ok: true, next: "/admin" });
  });

  it("没有 next 时按角色回退", async () => {
    mocks.verifyOtp.mockResolvedValue({
      id: "reader",
      phone: "13900139000",
      role: "READER",
    });

    const result = await verifyCodeAction(
      {},
      formData({ phone: "13900139000", code: "123456" }),
    );

    expect(result).toEqual({ ok: true, next: "/" });
  });
});
