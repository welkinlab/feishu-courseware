import { PrismaClient } from "@prisma/client";

/**
 * 开发环境会频繁热更新，复用全局实例避免创建过多连接；
 * 生产环境每个进程只创建一个 PrismaClient。
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
