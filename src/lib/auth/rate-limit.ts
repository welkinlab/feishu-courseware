import { prisma } from "@/lib/db/prisma";

/**
 * 固定窗口限流。
 *
 * 使用单条 INSERT ... ON CONFLICT ... RETURNING 完成“检查 + 自增”，
 * 避免先查后写导致的并发超限。
 */
export async function consumeRateLimit(bucket: string, limit: number, windowMs: number) {
  const now = Date.now();
  const windowStart = BigInt(Math.floor(now / windowMs) * windowMs);

  const rows = await prisma.$queryRaw<Array<{ count: number | bigint }>>`
    INSERT INTO rate_limits (bucket, window_start, count)
    VALUES (${bucket}, ${windowStart}, 1)
    ON CONFLICT(bucket, window_start) DO UPDATE SET count = count + 1
    WHERE rate_limits.count < ${limit}
    RETURNING count
  `;

  return rows.length > 0;
}
