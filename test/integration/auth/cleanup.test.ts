import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser, prisma, resetDatabase } from "@/test/db";
import { cleanupAuthData } from "@/lib/auth/cleanup";

beforeEach(async () => {
  await resetDatabase();
});

describe("cleanupAuthData", () => {
  it("只删除过期会话、过期/旧已消费 OTP 和超过 48 小时的限流记录", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const now = Date.now();

    await prisma.session.createMany({
      data: [
        {
          tokenHash: "expired-session",
          userId: user.id,
          expiresAt: BigInt(now - 1000),
          createdAt: BigInt(now - 10_000),
          lastSeenAt: BigInt(now - 10_000),
        },
        {
          tokenHash: "valid-session",
          userId: user.id,
          expiresAt: BigInt(now + 60_000),
          createdAt: BigInt(now),
          lastSeenAt: BigInt(now),
        },
      ],
    });

    await prisma.otpChallenge.createMany({
      data: [
        {
          id: "expired-otp",
          phone: "13900139000",
          codeHash: "hash",
          expiresAt: BigInt(now - 1000),
          attempts: 0,
          requestIp: "unknown",
          createdAt: BigInt(now - 10_000),
        },
        {
          id: "old-consumed-otp",
          phone: "13900139000",
          codeHash: "hash",
          expiresAt: BigInt(now - 1000),
          attempts: 0,
          consumedAt: BigInt(now - 25 * 60 * 60 * 1000),
          requestIp: "unknown",
          createdAt: BigInt(now - 26 * 60 * 60 * 1000),
        },
        {
          id: "valid-otp",
          phone: "13900139000",
          codeHash: "hash",
          expiresAt: BigInt(now + 60_000),
          attempts: 0,
          requestIp: "unknown",
          createdAt: BigInt(now),
        },
      ],
    });

    await prisma.rateLimit.createMany({
      data: [
        { bucket: "old", windowStart: BigInt(now - 49 * 60 * 60 * 1000), count: 1 },
        { bucket: "recent", windowStart: BigInt(now), count: 1 },
      ],
    });

    await cleanupAuthData();

    const sessions = await prisma.session.findMany();
    expect(sessions.map((session) => session.tokenHash)).toEqual(["valid-session"]);

    const challenges = await prisma.otpChallenge.findMany();
    expect(challenges.map((challenge) => challenge.id)).toEqual(["valid-otp"]);

    const limits = await prisma.rateLimit.findMany();
    expect(limits.map((limit) => limit.bucket)).toEqual(["recent"]);
  });
});
