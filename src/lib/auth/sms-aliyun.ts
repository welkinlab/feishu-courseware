import "server-only";

import Dysmsapi20170525, { SendSmsRequest } from "@alicloud/dysmsapi20170525";
import { $OpenApiUtil } from "@alicloud/openapi-core";

const SMS_ENDPOINT = "dysmsapi.aliyuncs.com";
const SMS_TIMEOUT_MS = 5_000;

type SmsErrorDetails = {
  code?: string;
  requestId?: string;
  cause?: unknown;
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

let client: Dysmsapi20170525 | undefined;

function getClient() {
  if (client) return client;

  client = new Dysmsapi20170525(
    new $OpenApiUtil.Config({
      accessKeyId: requiredEnv("ALIBABA_CLOUD_ACCESS_KEY_ID"),
      accessKeySecret: requiredEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET"),
      endpoint: SMS_ENDPOINT,
      connectTimeout: SMS_TIMEOUT_MS,
      readTimeout: SMS_TIMEOUT_MS,
    }),
  );
  return client;
}

/** 使用审核通过的签名和模板发送验证码；模板必须包含 code 变量。 */
export async function sendAliyunSms(phoneNumbers: string, code: string) {
  const signName = requiredEnv("ALIBABA_CLOUD_SMS_SIGN_NAME");
  const templateCode = requiredEnv("ALIBABA_CLOUD_SMS_TEMPLATE_CODE");

  try {
    const response = await getClient().sendSms(
      new SendSmsRequest({
        phoneNumbers,
        signName,
        templateCode,
        templateParam: JSON.stringify({ code }),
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
    if (error instanceof SmsDeliveryError) throw error;
    const message = error instanceof Error ? error.message : "未知错误";
    throw new SmsDeliveryError(`阿里云短信发送失败：${message}`, { cause: error });
  }
}
