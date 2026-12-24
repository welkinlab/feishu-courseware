import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { toUserRole, type SessionUser } from "@/lib/db/models";
import { isValidPhone, normalizePhone } from "@/lib/auth/phone";
import { cleanupAuthData } from "@/lib/auth/cleanup";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/db/audit-logs";
import { findActiveUserByPhone, markUserLogin } from "@/lib/db/users";
import { SmsDeliveryError, sendOtpSms } from "@/lib/auth/sms";

const CODE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/** 演示验证码只允许在开发环境开启。 */
function isDemoOtpEnabled() {
  return process.env.NODE_ENV !== "production" && process.env.DEMO_OTP === "true";
}

/** 生产环境必须使用独立 pepper；开发环境允许本地默认值。 */
function otpPepper() {
  const pepper = process.env.OTP_PEPPER?.trim();
  if (pepper && pepper !== "development-pepper") return pepper;
  if (process.env.NODE_ENV !== "production") return "development-pepper";
  throw new Error("生产环境必须配置独立的 OTP_PEPPER");
}

function hashCode(id: string, phone: string, code: string) {
  return createHash("sha256")
    .update(`${id}:${phone}:${code}:${otpPepper()}`)
    .digest("hex");
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export interface RequestOtpResult {
  ok: boolean;
  message: string;
  demoCode?: string;
}

/**
 * 请求验证码。
 *
 * 手机号维度始终限流；只有拿到可信 IP 时才追加 IP 维度，避免共用默认桶。
 */
export async function requestOtp(rawPhone: string, ip: string | null): Promise<RequestOtpResult> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) {
    return { ok: false, message: "请输入有效的手机号" };
  }

  void cleanupAuthData().catch((error) => {
    console.warn(
      "[otp] 清理过期认证数据失败",
      error instanceof Error ? error.message : String(error),
    );
  });

  const limits: [string, number, number][] = [
    [`otp-send:phone:${phone}:60s`, 1, 60_000],
    [`otp-send:phone:${phone}:10m`, 5, 10 * 60_000],
    [`otp-send:phone:${phone}:1d`, 20, 24 * 60 * 60_000],
  ];
  if (ip) {
    limits.push(
      [`otp-send:ip:${ip}:10m`, 10, 10 * 60_000],
      [`otp-send:ip:${ip}:1d`, 30, 24 * 60 * 60_000],
    );
  }

  for (const [bucket, limit, windowMs] of limits) {
    if (!(await consumeRateLimit(bucket, limit, windowMs))) {
      return { ok: false, message: "发送过于频繁，请稍后再试" };
    }
  }

  const demoOtp = isDemoOtpEnabled();
  if (!demoOtp) {
    const user = await findActiveUserByPhone(phone);
    // 非白名单号码返回统一成功响应，避免枚举，同时避免真实短信费用。
    if (!user) return { ok: true, message: "验证码已发送" };
  }

  const now = Date.now();
  const nowBig = BigInt(now);
  const id = randomBytes(18).toString("base64url");
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");

  await prisma.$transaction([
    // 同一手机号只允许最新一条验证码有效。
    prisma.otpChallenge.updateMany({
      where: { phone, consumedAt: null },
      data: { consumedAt: nowBig },
    }),
    prisma.otpChallenge.create({
      data: {
        id,
        phone,
        codeHash: hashCode(id, phone, code),
        expiresAt: nowBig + BigInt(CODE_TTL_MS),
        attempts: 0,
        requestIp: ip ?? "unknown",
        createdAt: nowBig,
      },
    }),
  ]);

  if (demoOtp) {
    return { ok: true, message: "验证码已生成", demoCode: code };
  }

  try {
    await sendOtpSms(phone, code, {
      validMinutes: Math.round(CODE_TTL_MS / 60_000),
    });
    return { ok: true, message: "验证码已发送" };
  } catch (error) {
    const details: { name: string; code?: string; requestId?: string } = {
      name: error instanceof Error ? error.name : "UnknownError",
    };
    if (error instanceof SmsDeliveryError) {
      details.code = error.code;
      details.requestId = error.requestId;
    }
    console.error("[otp] 验证码短信发送失败", details);
    return { ok: false, message: "验证码发送失败，请稍后重试" };
  }
}

/** 校验验证码；成功时消费 challenge 并创建会话。 */
export async function verifyOtp(
  rawPhone: string,
  rawCode: string,
  ip: string | null,
): Promise<SessionUser | null> {
  const phone = normalizePhone(rawPhone);
  const code = rawCode.trim();
  if (!isValidPhone(phone) || !/^\d{6}$/.test(code)) return null;

  if (!(await consumeRateLimit(`otp-verify:phone:${phone}:10m`, 20, 10 * 60_000))) {
    return null;
  }
  if (ip && !(await consumeRateLimit(`otp-verify:ip:${ip}:10m`, 30, 10 * 60_000))) {
    return null;
  }

  const now = Date.now();
  const nowBig = BigInt(now);
  const challenge = await prisma.otpChallenge.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (
    !challenge ||
    challenge.expiresAt <= nowBig ||
    challenge.attempts >= MAX_ATTEMPTS
  ) {
    return null;
  }

  // 先以原子条件更新占用一次校验额度，避免并发请求绕过 MAX_ATTEMPTS 限制。
  const attemptSlot = await prisma.otpChallenge.updateMany({
    where: {
      id: challenge.id,
      consumedAt: null,
      expiresAt: { gt: nowBig },
      attempts: { lt: MAX_ATTEMPTS },
    },
    data: { attempts: { increment: 1 } },
  });
  if (attemptSlot.count === 0) return null;

  if (!safeEqual(hashCode(challenge.id, phone, code), challenge.codeHash)) {
    return null;
  }

  // 条件更新保证同一验证码只能被消费一次。
  const claimed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: nowBig },
  });
  if (claimed.count === 0) return null;

  const user = await findActiveUserByPhone(phone);
  if (!user) return null;

  const role = toUserRole(user.role);
  await markUserLogin(user.id, now);
  await createSession(user.id);
  await recordAuditLog({
    actorId: user.id,
    actorPhone: user.phone,
    actorRole: role,
    action: "USER_LOGIN",
    targetType: "USER",
    targetId: user.id,
    targetLabel: user.phone,
    detail: { ip: ip ?? "unknown" },
    createdAt: now,
  });

  return {
    id: user.id,
    phone: user.phone,
    role,
  };
}
