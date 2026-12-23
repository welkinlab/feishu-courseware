import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import type { UserRole } from "@/lib/db/models";

export { prisma };

/** 清空所有业务表，保留 schema；每个需要数据库的用例前调用。 */
export async function resetDatabase() {
  await prisma.$transaction([
    prisma.session.deleteMany(),
    prisma.otpChallenge.deleteMany(),
    prisma.rateLimit.deleteMany(),
    prisma.articleVisibility.deleteMany(),
    prisma.siteSetting.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export async function createTestUser(options: {
  phone?: string;
  role?: UserRole;
  disabled?: boolean;
  lastLoginAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}) {
  const now = Date.now();
  return prisma.user.create({
    data: {
      id: randomUUID(),
      phone: options.phone ?? "13800138000",
      role: options.role ?? "READER",
      disabledAt: options.disabled ? BigInt(now) : null,
      createdAt: BigInt(options.createdAt ?? now),
      updatedAt: BigInt(options.updatedAt ?? now),
      lastLoginAt:
        options.lastLoginAt === null || options.lastLoginAt === undefined
          ? null
          : BigInt(options.lastLoginAt),
    },
  });
}
