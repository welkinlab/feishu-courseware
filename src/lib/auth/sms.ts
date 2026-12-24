import "server-only";

import Dysmsapi20170525, { SendSmsRequest } from "@alicloud/dysmsapi20170525";
import OpenApiClient, { $OpenApiUtil, OpenApiUtil } from "@alicloud/openapi-core";
import { RuntimeOptions } from "@darabonba/typescript";

const DYSMS_ENDPOINT = "dysmsapi.aliyuncs.com";
const DYPNS_ENDPOINT = "dypnsapi.aliyuncs.com";
const SMS_TIMEOUT_MS = 5_000;
const DEFAULT_OTP_VALID_MINUTES = 5;

type SmsProvider = "dysms" | "dypns";

type SmsSendInput = {
  phone: string;
  code: string;
  signName: string;
  templateCode: string;
  validMinutes: number;
};

type SmsErrorDetails = {
  code?: string;
  requestId?: string;
  cause?: unknown;
};

type DypnsVerifyCodeResponseBody = {
  Code?: string;
  code?: string;
  RequestId?: string;
  requestId?: string;
  Success?: boolean;
  success?: boolean;
};

export class SmsConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SmsConfigurationError";
  }
}

export class SmsDeliveryError extends Error {
  readonly code?: string;
  readonly requestId?: string;
  readonly cause?: unknown;

  constructor(message: string, details: SmsErrorDetails = {}) {
    super(message);
    this.name = "SmsDeliveryError";
    this.code = details.code;
    this.requestId = details.requestId;
    this.cause = details.cause;
  }
}

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new SmsConfigurationError(`缺少阿里云短信配置：${name}`);
  return value;
}

function resolveSmsProvider(): SmsProvider {
  const provider = process.env.ALIBABA_CLOUD_SMS_PROVIDER?.trim().toLowerCase();
  if (!provider || provider === "dysms") return "dysms";
  if (provider === "dypns") return "dypns";
  throw new SmsConfigurationError(
    `不支持的阿里云短信服务提供方：${provider}（ALIBABA_CLOUD_SMS_PROVIDER 仅支持 dysms 或 dypns）`,
  );
}

function createClientConfig(endpoint: string) {
  return new $OpenApiUtil.Config({
    accessKeyId: requiredEnv("ALIBABA_CLOUD_ACCESS_KEY_ID"),
    accessKeySecret: requiredEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET"),
    endpoint,
    connectTimeout: SMS_TIMEOUT_MS,
    readTimeout: SMS_TIMEOUT_MS,
  });
}

let dysmsClient: Dysmsapi20170525 | undefined;
let dypnsClient: OpenApiClient | undefined;

function getDysmsClient() {
  if (!dysmsClient) {
    dysmsClient = new Dysmsapi20170525(createClientConfig(DYSMS_ENDPOINT));
  }
  return dysmsClient;
}

function getDypnsClient() {
  if (!dypnsClient) {
    dypnsClient = new OpenApiClient(createClientConfig(DYPNS_ENDPOINT));
  }
  return dypnsClient;
}

function toSmsDeliveryError(error: unknown) {
  if (error instanceof SmsDeliveryError) return error;
  const message = error instanceof Error ? error.message : "未知错误";
  return new SmsDeliveryError(`阿里云短信发送失败：${message}`, { cause: error });
}

async function sendWithDysms(input: SmsSendInput) {
  try {
    const response = await getDysmsClient().sendSms(
      new SendSmsRequest({
        phoneNumbers: input.phone,
        signName: input.signName,
        templateCode: input.templateCode,
        templateParam: JSON.stringify({ code: input.code }),
      }),
    );

    if (response.body?.code !== "OK") {
      const errorCode = response.body?.code ?? "UNKNOWN";
      throw new SmsDeliveryError(`阿里云短信发送失败：${errorCode}`, {
        code: errorCode,
        requestId: response.body?.requestId,
      });
    }
  } catch (error) {
    throw toSmsDeliveryError(error);
  }
}

async function sendWithDypns(input: SmsSendInput) {
  try {
    const request = new $OpenApiUtil.OpenApiRequest({
      query: OpenApiUtil.query({
        PhoneNumber: input.phone,
        SignName: input.signName,
        TemplateCode: input.templateCode,
        TemplateParam: JSON.stringify({
          code: input.code,
          min: String(input.validMinutes),
        }),
      }),
    });
    const params = new $OpenApiUtil.Params({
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

    const response = await getDypnsClient().callApi(
      params,
      request,
      new RuntimeOptions({}),
    );
    const rawBody: unknown = response.body;
    const body: DypnsVerifyCodeResponseBody =
      typeof rawBody === "object" && rawBody !== null
        ? (rawBody as DypnsVerifyCodeResponseBody)
        : {};
    const code = body.Code ?? body.code;
    const success = body.Success ?? body.success;
    const requestId = body.RequestId ?? body.requestId;

    if (code !== "OK" || success === false) {
      const errorCode = code && code !== "OK" ? code : "UNKNOWN";
      throw new SmsDeliveryError(`阿里云短信发送失败：${errorCode}`, {
        code: errorCode,
        requestId,
      });
    }
  } catch (error) {
    throw toSmsDeliveryError(error);
  }
}

/** 通过阿里云短信服务发送 OTP 验证码；dysms 模板需包含 code，dypns 模板需包含 code 与 min。 */
export async function sendOtpSms(
  phone: string,
  code: string,
  options: { validMinutes?: number } = {},
) {
  const provider = resolveSmsProvider();
  const signName = requiredEnv("ALIBABA_CLOUD_SMS_SIGN_NAME");
  const templateCode = requiredEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE");
  const input: SmsSendInput = {
    phone,
    code,
    signName,
    templateCode,
    validMinutes: options.validMinutes ?? DEFAULT_OTP_VALID_MINUTES,
  };

  if (provider === "dypns") {
    await sendWithDypns(input);
    return;
  }
  await sendWithDysms(input);
}
