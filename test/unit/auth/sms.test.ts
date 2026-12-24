import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  clientConfigs,
  dypnsClientConfigs,
  sendSmsMock,
  callApiMock,
  openApiRequests,
  openApiParams,
  openApiRuntimes,
} = vi.hoisted(() => ({
  clientConfigs: [] as Array<Record<string, unknown>>,
  dypnsClientConfigs: [] as Array<Record<string, unknown>>,
  sendSmsMock: vi.fn(),
  callApiMock: vi.fn(),
  openApiRequests: [] as Array<Record<string, unknown>>,
  openApiParams: [] as Array<Record<string, unknown>>,
  openApiRuntimes: [] as unknown[],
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

vi.mock("@alicloud/openapi-core", () => ({
  default: class {
    constructor(config: Record<string, unknown>) {
      dypnsClientConfigs.push(config);
    }

    callApi = async (
      params: Record<string, unknown>,
      request: Record<string, unknown>,
      runtime: unknown,
    ) => {
      openApiParams.push(params);
      openApiRequests.push(request);
      openApiRuntimes.push(runtime);
      return callApiMock(params, request, runtime);
    };
  },
  $OpenApiUtil: {
    Config: class {
      constructor(map?: Record<string, unknown>) {
        Object.assign(this, map);
      }
    },
    OpenApiRequest: class {
      constructor(map?: Record<string, unknown>) {
        Object.assign(this, map);
      }
    },
    Params: class {
      constructor(map?: Record<string, unknown>) {
        Object.assign(this, map);
      }
    },
  },
  OpenApiUtil: {
    query: (filter: Record<string, unknown>) => filter,
  },
}));

async function loadSender() {
  vi.resetModules();
  return import("@/lib/auth/sms");
}

beforeEach(() => {
  clientConfigs.length = 0;
  dypnsClientConfigs.length = 0;
  openApiRequests.length = 0;
  openApiParams.length = 0;
  openApiRuntimes.length = 0;
  sendSmsMock.mockReset();
  callApiMock.mockReset();
  sendSmsMock.mockResolvedValue({
    body: { code: "OK", message: "OK", requestId: "request-1" },
  });
  callApiMock.mockResolvedValue({
    body: { Code: "OK", Success: true, RequestId: "dypns-request-1" },
  });
  vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_ID", "test-access-key");
  vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET", "test-secret");
  vi.stubEnv("ALIBABA_CLOUD_SMS_SIGN_NAME", "课程登录");
  vi.stubEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE", "SMS_TEST");
  vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "");
});

describe("sendOtpSms · dysms（默认）", () => {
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
    expect(dypnsClientConfigs).toHaveLength(0);
    expect(callApiMock).not.toHaveBeenCalled();
  });

  it("显式配置 dysms 时仍走传统短信路径", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", " DYSMS ");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).resolves.toBeUndefined();

    expect(sendSmsMock).toHaveBeenCalledOnce();
    expect(dypnsClientConfigs).toHaveLength(0);
    expect(callApiMock).not.toHaveBeenCalled();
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

  it("SDK 抛出非 Error 值时使用通用错误信息", async () => {
    sendSmsMock.mockRejectedValue("boom");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      message: "阿里云短信发送失败：未知错误",
    });
  });

  it("缺少任一必需配置时在创建客户端前失败", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE", "");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toThrow("缺少阿里云短信配置");
    expect(clientConfigs).toHaveLength(0);
    expect(sendSmsMock).not.toHaveBeenCalled();
  });
});

describe("sendOtpSms · dypns（号码认证 SendSmsVerifyCode）", () => {
  it("调用 dypnsapi 并使用 PhoneNumber 与 code/min 模板参数", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", " DYPNS ");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).resolves.toBeUndefined();

    expect(dypnsClientConfigs).toHaveLength(1);
    expect(dypnsClientConfigs[0]).toMatchObject({
      accessKeyId: "test-access-key",
      accessKeySecret: "test-secret",
      endpoint: "dypnsapi.aliyuncs.com",
      connectTimeout: 5_000,
      readTimeout: 5_000,
    });
    expect(openApiParams).toHaveLength(1);
    expect(openApiParams[0]).toMatchObject({
      action: "SendSmsVerifyCode",
      version: "2017-05-25",
      protocol: "HTTPS",
      pathname: "/",
      method: "POST",
      authType: "AK",
      style: "RPC",
      reqBodyType: "formData",
      bodyType: "json",
    });
    expect(openApiRequests).toHaveLength(1);
    expect(openApiRequests[0]).toMatchObject({
      query: {
        PhoneNumber: "13800138000",
        SignName: "课程登录",
        TemplateCode: "SMS_TEST",
        TemplateParam: JSON.stringify({ code: "123456", min: "5" }),
      },
    });
    expect(openApiRequests[0]?.query).not.toHaveProperty("PhoneNumbers");
    expect(JSON.parse(String((openApiRequests[0]?.query as Record<string, string>)?.TemplateParam)))
      .toEqual({ code: "123456", min: "5" });
    expect(openApiRuntimes[0]).toBeDefined();
    expect(sendSmsMock).not.toHaveBeenCalled();
    expect(clientConfigs).toHaveLength(0);
  });

  it("自定义 validMinutes 时写入 min 且兼容小写响应字段", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockResolvedValue({
      body: { code: "OK", success: true, requestId: "dypns-request-camel" },
    });
    const { sendOtpSms } = await loadSender();

    await expect(
      sendOtpSms("13800138000", "654321", { validMinutes: 10 }),
    ).resolves.toBeUndefined();

    expect(openApiRequests[0]).toMatchObject({
      query: {
        TemplateParam: JSON.stringify({ code: "654321", min: "10" }),
      },
    });
  });

  it("dypns 返回非 OK 大写状态时暴露错误码与 requestId", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockResolvedValue({
      body: {
        Code: "isv.SMS_VERIFY_CODE_LIMIT",
        Message: "触发限流",
        RequestId: "dypns-request-2",
        Success: false,
      },
    });
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      code: "isv.SMS_VERIFY_CODE_LIMIT",
      requestId: "dypns-request-2",
      message: "阿里云短信发送失败：isv.SMS_VERIFY_CODE_LIMIT",
    });
  });

  it("dypns 返回小写错误字段时同样拒绝发送", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockResolvedValue({
      body: {
        code: "isv.INVALID_PARAMETERS",
        message: "参数错误",
        requestId: "dypns-request-3",
        success: false,
      },
    });
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      code: "isv.INVALID_PARAMETERS",
      requestId: "dypns-request-3",
    });
  });

  it("Code 为 OK 但 Success=false 时仍视为失败", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockResolvedValue({
      body: { Code: "OK", Success: false, RequestId: "dypns-request-4" },
    });
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      code: "UNKNOWN",
      requestId: "dypns-request-4",
    });
  });

  it("响应体缺失时以 UNKNOWN 拒绝发送", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockResolvedValue({ body: null });
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsDeliveryError",
      code: "UNKNOWN",
      requestId: undefined,
    });
  });

  it("dypns 调用异常时拒绝发送", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "dypns");
    callApiMock.mockRejectedValue(new Error("dypns unavailable"));
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toThrow("dypns unavailable");
  });
});

describe("sendOtpSms · 配置校验", () => {
  it("不支持的短信提供方抛出 SmsConfigurationError 且不创建客户端", async () => {
    vi.stubEnv("ALIBABA_CLOUD_SMS_PROVIDER", "sendgrid");
    const { sendOtpSms } = await loadSender();

    await expect(sendOtpSms("13800138000", "123456")).rejects.toMatchObject({
      name: "SmsConfigurationError",
      message: expect.stringContaining("sendgrid"),
    });
    expect(clientConfigs).toHaveLength(0);
    expect(dypnsClientConfigs).toHaveLength(0);
    expect(sendSmsMock).not.toHaveBeenCalled();
    expect(callApiMock).not.toHaveBeenCalled();
  });
});
