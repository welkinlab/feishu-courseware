import { beforeEach, describe, expect, it, vi } from "vitest";

const { clientConfigs, sendSmsMock } = vi.hoisted(() => ({
  clientConfigs: [] as Array<Record<string, unknown>>,
  sendSmsMock: vi.fn(),
}));

vi.mock("@alicloud/dysmsapi20170525", () => ({
  default: class {
    constructor(config: Record<string, unknown>) {
      clientConfigs.push(config);
    }

    sendSms = sendSmsMock;
  },
  SendSmsRequest: class {
    phoneNumbers?: string;
    signName?: string;
    templateCode?: string;
    templateParam?: string;

    constructor(map?: Record<string, unknown>) {
      Object.assign(this, map);
    }
  },
}));

async function loadSender() {
  vi.resetModules();
  return import("@/lib/auth/sms");
}

beforeEach(() => {
  clientConfigs.length = 0;
  sendSmsMock.mockReset();
  sendSmsMock.mockResolvedValue({
    body: { code: "OK", message: "OK", requestId: "request-1" },
  });
  vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_ID", "test-access-key");
  vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET", "test-secret");
  vi.stubEnv("ALIBABA_CLOUD_SMS_SIGN_NAME", "课程登录");
  vi.stubEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE", "SMS_TEST");
});

describe("sendOtpSms", () => {
  it("使用服务端凭证、签名和 code 模板变量发送", async () => {
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).resolves.toBeUndefined();

    expect(clientConfigs).toHaveLength(1);
    expect(clientConfigs[0]).toMatchObject({
      accessKeyId: "test-access-key",
      accessKeySecret: "test-secret",
      endpoint: "dysmsapi.aliyuncs.com",
      connectTimeout: 5_000,
      readTimeout: 5_000,
    });
    expect(sendSmsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneNumbers: "13800138000",
        signName: "课程登录",
        templateCode: "SMS_TEST",
        templateParam: JSON.stringify({ code: "123456" }),
      }),
    );
  });

  it("阿里云返回非 OK 状态时拒绝发送", async () => {
    sendSmsMock.mockResolvedValue({
      body: {
        code: "isv.BUSINESS_LIMIT_CONTROL",
        message: "触发限流",
        requestId: "request-2",
      },
    });
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      code: "isv.BUSINESS_LIMIT_CONTROL",
      requestId: "request-2",
    });
  });

  it("网络或 SDK 异常时拒绝发送", async () => {
    sendSmsMock.mockRejectedValue(new Error("network unavailable"));
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toThrow("network unavailable");
  });

  it("缺少任一必需配置时在创建客户端前失败", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE", "");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toThrow("缺少阿里云短信配置");
    expect(clientConfigs).toHaveLength(0);
    expect(sendSmsMock).not.toHaveBeenCalled();
  });
});
