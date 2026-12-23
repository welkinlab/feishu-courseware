import "server-only";

import { sendAliyunSms } from "@/lib/auth/sms-aliyun";

/** OTP 业务只依赖短信发送接口，便于替换供应商。 */
export async function sendOtpSms(phone: string, code: string) {
  await sendAliyunSms(phone, code);
}
