import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestUser, prisma, resetDatabase } from "@/test/db";

const { cookieJar, cookieStore } = vi.hoisted(() => {
  const jar = new Map<string, string>();
  return {
    cookieJar: jar,
    cookieStore: {
      get(name: string) {
        const value = jar.get(name);
        return value ? { name, value } : undefined;
      },
      set(name: string, value: string) {
        jar.set(name, value);
      },
      delete(name: string) {
        jar.delete(name);
      },
    },
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

const { sendOtpSmsMock, SmsDeliveryErrorMock } = vi.hoisted(() => {
  class SmsDeliveryErrorMock extends Error {
    readonly code?: string;
    readonly requestId?: string;

    constructor(message: string, details: { code?: string; requestId?: string } = {}) {
      super(message);
      this.name = "SmsDeliveryError";
      this.code = details.code;
      this.requestId = details.requestId;
    }
  }
  return { sendOtpSmsMock: vi.fn(), SmsDeliveryErrorMock };
});

vi.mock("@/lib/auth/sms", () => ({
  sendOtpSms: sendOtpSmsMock,
  SmsDeliveryError: SmsDeliveryErrorMock,
}));

import { requestOtp, verifyOtp } from "@/lib/auth/otp";

beforeEach(async () => {

  sendOtpSmsMock.mockReset();
  sendOtpSmsMock.mockResolvedValue(undefined);
  await resetDatabase();
  cookieJar.clear();
});

describe("requestOtp", () => {
  it("拒绝无效手机号且不写入 challenge", async () => {
    const result = await requestOtp("12345", null);

    expect(result.ok).toBe(false);
    expect(result.message).toBe("请输入有效的手机号");
    await expect(prisma.otpChallenge.count()).resolves.toBe(0);
  });

  it("开发环境返回演示验证码，数据库只保存哈希", async () => {
    const result = await requestOtp("139 0013 9000", "10.0.0.1");

    expect(result.ok).toBe(true);
    expect(result.demoCode).toMatch(/^\d{6}$/);

    const challenge = await prisma.otpChallenge.findFirstOrThrow();
    expect(challenge.phone).toBe("13900139000");
    expect(challenge.requestIp).toBe("10.0.0.1");
    expect(challenge.codeHash).not.toBe(result.demoCode);
    expect(challenge.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(challenge.expiresAt - challenge.createdAt).toBe(BigInt(5 * 60 * 1000));
    expect(sendOtpSmsMock).not.toHaveBeenCalled();
  });

  it("同一手机号同时只保留最新一条有效 challenge", async () => {
    await createTestUser({ phone: "13900139000" });
    const first = await requestOtp("13900139000", null);
    await prisma.rateLimit.deleteMany();
    const second = await requestOtp("13900139000", null);

    expect(second.ok).toBe(true);
    expect(second.demoCode).toMatch(/^\d{6}$/);
    const challenges = await prisma.otpChallenge.findMany({
      orderBy: { createdAt: "asc" },
    });
    expect(challenges).toHaveLength(2);
    expect(challenges[0]?.consumedAt).not.toBeNull();
    expect(challenges[1]?.consumedAt).toBeNull();

    await expect(verifyOtp("13900139000", second.demoCode!, null)).resolves.not.toBeNull();
    expect(first.ok && second.ok).toBe(true);
  });

  it("手机号维度限流阻止连续发送", async () => {
    await expect(requestOtp("13900139000", null)).resolves.toMatchObject({ ok: true });
    await expect(requestOtp("13900139000", null)).resolves.toMatchObject({
      ok: false,
      message: "发送过于频繁，请稍后再试",
    });
    await expect(requestOtp("13900139001", null)).resolves.toMatchObject({ ok: true });
    await expect(prisma.otpChallenge.count()).resolves.toBe(2);
  });

  it("关闭演示验证码后通过短信平台发送且不返回明文", async () => {
    await createTestUser({ phone: "13900139000" });
    vi.stubEnv("DEMO_OTP", "false");
    const result = await requestOtp("139 0013 9000", null);

    expect(result).toMatchObject({ ok: true, message: "验证码已发送" });
    expect(result.demoCode).toBeUndefined();
    expect(sendOtpSmsMock).toHaveBeenCalledWith(
      "13900139000",
      expect.stringMatching(/^\d{6}$/),
      { validMinutes: 5 },
    );
    await expect(prisma.otpChallenge.count()).resolves.toBe(1);
  });

  it("生产环境忽略演示开关并发送真实短信", async () => {
    await createTestUser({ phone: "13900139000" });
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_OTP", "true");

    const result = await requestOtp("13900139000", null);

    expect(result).toMatchObject({ ok: true, message: "验证码已发送" });
    expect(result.demoCode).toBeUndefined();
    expect(sendOtpSmsMock).toHaveBeenCalledOnce();
  });

  it("非白名单手机号不创建 challenge 也不发送短信", async () => {
    vi.stubEnv("DEMO_OTP", "false");

    const result = await requestOtp("13900139000", null);

    expect(result).toMatchObject({ ok: true, message: "验证码已发送" });
    expect(sendOtpSmsMock).not.toHaveBeenCalled();
    await expect(prisma.otpChallenge.count()).resolves.toBe(0);
  });

  it("短信平台失败时返回通用错误且不暴露验证码", async () => {
    await createTestUser({ phone: "13900139000" });
    vi.stubEnv("DEMO_OTP", "false");
    sendOtpSmsMock.mockRejectedValue(new Error("provider unavailable"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await requestOtp("13900139000", null);

    expect(result).toEqual({ ok: false, message: "验证码发送失败，请稍后重试" });
    expect(sendOtpSmsMock).toHaveBeenCalledOnce();
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("provider unavailable");
    await expect(prisma.otpChallenge.count()).resolves.toBe(1);
  });

  it("短信平台返回结构化错误时记录错误码与请求 ID，但不泄露手机号、验证码或密钥", async () => {
    await createTestUser({ phone: "13900139000" });
    vi.stubEnv("DEMO_OTP", "false");
    vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET", "super-secret-access-key");
    sendOtpSmsMock.mockRejectedValue(
      new SmsDeliveryErrorMock("isv.SMS_TEMPLATE_ILLEGAL", {
        code: "isv.SMS_TEMPLATE_ILLEGAL",
        requestId: "request-abc",
      }),
    );
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await requestOtp("139 0013 9000", null);

    expect(result).toEqual({ ok: false, message: "验证码发送失败，请稍后重试" });
    const logged = JSON.stringify(errorLog.mock.calls);
    expect(logged).toContain("SmsDeliveryError");
    expect(logged).toContain("isv.SMS_TEMPLATE_ILLEGAL");
    expect(logged).toContain("request-abc");
    expect(logged).not.toContain("13900139000");
    expect(logged).not.toContain("super-secret-access-key");
    const sentCode = sendOtpSmsMock.mock.calls[0]?.[1] as string;
    expect(sentCode).toMatch(/^\d{6}$/);
    expect(logged).not.toContain(sentCode);
  });
});

describe("verifyOtp", () => {
  it("验证成功后消费 challenge、更新登录时间并创建会话", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);

    const verified = await verifyOtp("13900139000", request.demoCode!, null);

    expect(verified).toEqual({
      id: user.id,
      phone: "13900139000",
      role: "READER",
    });
    expect(cookieJar.has("courseware_session")).toBe(true);
    await expect(prisma.session.count()).resolves.toBe(1);

    const challenge = await prisma.otpChallenge.findFirstOrThrow();
    expect(challenge.consumedAt).not.toBeNull();
    const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(Number(updatedUser.lastLoginAt)).toBeGreaterThan(0);
    const loginLogs = await prisma.auditLog.findMany({ where: { action: "USER_LOGIN" } });
    expect(loginLogs).toHaveLength(1);
    expect(loginLogs[0]?.actorPhone).toBe("13900139000");
  });

  it("验证码错误时增加尝试次数，随后正确验证码仍可登录", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);
    const wrongCode = request.demoCode === "000000" ? "000001" : "000000";

    await expect(verifyOtp("13900139000", wrongCode, null)).resolves.toBeNull();
    const afterWrong = await prisma.otpChallenge.findFirstOrThrow();
    expect(afterWrong.attempts).toBe(1);
    await expect(prisma.session.count()).resolves.toBe(0);

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.not.toBeNull();
  });

  it("达到最大尝试次数后拒绝验证", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);
    await prisma.otpChallenge.updateMany({ data: { attempts: 5 } });

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);
  });

  it("并发错误尝试严格受 MAX_ATTEMPTS 限制", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);
    const wrongCode = request.demoCode === "000000" ? "000001" : "000000";

    await Promise.all(
      Array.from({ length: 8 }, () => verifyOtp("13900139000", wrongCode, null)),
    );

    const challenge = await prisma.otpChallenge.findFirstOrThrow();
    expect(challenge.attempts).toBe(5);
    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
  });

  it("过期验证码不可用", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);
    await prisma.otpChallenge.updateMany({
      data: { expiresAt: BigInt(Date.now() - 1) },
    });

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
  });

  it("验证码只能消费一次", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", null);

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.not.toBeNull();
    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(1);
  });

  it("停用用户即使验证码正确也无法登录", async () => {
    await createTestUser({ phone: "13900139000", disabled: true });
    const request = await requestOtp("13900139000", null);

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);
    const challenge = await prisma.otpChallenge.findFirstOrThrow();
    expect(challenge.consumedAt).not.toBeNull();
  });

  it("会员已过期的读者无法通过验证码登录", async () => {
    await createTestUser({ phone: "13900139000", expiresAt: Date.now() - 1000 });
    const request = await requestOtp("13900139000", null);

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);
  });

  it("没有白名单记录时无法登录", async () => {
    const request = await requestOtp("13900139000", null);

    await expect(verifyOtp("13900139000", request.demoCode!, null)).resolves.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);
  });

  it("拒绝格式错误的手机号或验证码", async () => {
    await expect(verifyOtp("123", "123456", null)).resolves.toBeNull();
    await expect(verifyOtp("13900139000", "12a456", null)).resolves.toBeNull();
  });

  it("带 IP 请求的 challenge 记录来源 IP", async () => {
    await createTestUser({ phone: "13900139000" });
    const request = await requestOtp("13900139000", "203.0.113.9");

    await expect(verifyOtp("13900139000", request.demoCode!, "203.0.113.9")).resolves.not.toBeNull();
    const challenge = await prisma.otpChallenge.findFirstOrThrow();
    expect(challenge.requestIp).toBe("203.0.113.9");
  });
});
