import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendAliyunSms: vi.fn(async () => {}),
}));

vi.mock("@/lib/auth/sms-aliyun", () => ({
  sendAliyunSms: mocks.sendAliyunSms,
}));

import { sendOtpSms } from "@/lib/auth/sms";

describe("sendOtpSms", () => {
  it("把手机号和验证码交给短信实现", async () => {
    await sendOtpSms("13900139000", "123456");

    expect(mocks.sendAliyunSms).toHaveBeenCalledWith("13900139000", "123456");
  });
});
