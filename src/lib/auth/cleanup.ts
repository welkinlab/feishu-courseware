import { prisma } from "@/lib/db/prisma";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
let lastCleanupAt = 0;

/**
 * 低频清理过期认证数据。
 *
 * 只在 OTP 请求路径中触发，并用模块内时间戳节流，避免每次请求都执行删除。
 */
export async function cleanupAuthData() {
  const now = Date.now();
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
  lastCleanupAt = now;

  const nowBig = BigInt(now);
  const cutoff = now - 24 * 60 * 60 * 1000;

  await prisma.$transaction([
    prisma.session.deleteMany({
      where: { expiresAt: { lte: nowBig } },
    }),
    prisma.otpChallenge.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: nowBig } },
          { consumedAt: { not: null, lte: BigInt(cutoff) } },
        ],
      },
    }),
    prisma.rateLimit.deleteMany({
      where: { windowStart: { lt: BigInt(now - 48 * 60 * 60 * 1000) } },
    }),
  ]);
}
