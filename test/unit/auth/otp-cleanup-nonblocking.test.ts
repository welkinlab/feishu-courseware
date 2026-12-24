import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cleanupAuthData: vi.fn(
    () => new Promise<void>(() => {
      // 永不 resolve，验证 OTP 请求不会等待清理完成
    }),
  ),
  consumeRateLimit: vi.fn(async () => false),
}));

vi.mock("@/lib/auth/cleanup", () => ({
  cleanupAuthData: mocks.cleanupAuthData,
}));
vi.mock("@/lib/auth/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
}));

import { requestOtp } from "@/lib/auth/otp";

describe("requestOtp cleanup scheduling", () => {
  it("清理任务挂起时 OTP 请求仍立即返回", async () => {
    const result = await requestOtp("13900139000", null);

    expect(mocks.cleanupAuthData).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: false, message: "发送过于频繁，请稍后再试" });
  });
});
