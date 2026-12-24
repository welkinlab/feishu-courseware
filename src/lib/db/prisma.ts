import { PrismaClient } from "@prisma/client";

/**
 * 开发环境会频繁热更新，复用全局实例避免创建过多连接；
 * 生产环境每个进程只创建一个 PrismaClient。
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const SQLITE_PRAGMA_STATEMENTS: ReadonlyArray<{
  statement: string;
  mode: "query" | "execute";
}> = [
  { statement: "PRAGMA journal_mode = WAL", mode: "query" },
  { statement: "PRAGMA busy_timeout = 5000", mode: "query" },
  { statement: "PRAGMA synchronous = NORMAL", mode: "execute" },
  { statement: "PRAGMA temp_store = MEMORY", mode: "execute" },
  { statement: "PRAGMA cache_size = -16000", mode: "execute" },
];

const pragmaInitializations = new WeakMap<object, Promise<void>>();

/** 仅文件型 SQLite 需要设置并发 PRAGMA；内存库/其它数据库直接跳过。 */
export function isFileSqliteDatabaseUrl(databaseUrl = process.env.DATABASE_URL) {
  if (typeof databaseUrl !== "string") return false;
  const trimmed = databaseUrl.trim();
  return /^file:/i.test(trimmed) && !/^file::memory:/i.test(trimmed);
}

/**
 * 为 SQLite 连接设置 WAL 与并发相关 PRAGMA。
 * 每个 PrismaClient 实例只执行一次；若测试替身缺少 raw 查询方法则安全跳过。
 */
export function initializeSqlitePragmas(
  client: unknown,
  databaseUrl = process.env.DATABASE_URL,
): Promise<void> {
  if (!isFileSqliteDatabaseUrl(databaseUrl)) return Promise.resolve();
  if (!client || typeof client !== "object") return Promise.resolve();

  const existing = pragmaInitializations.get(client);
  if (existing) return existing;

  const clientRecord = client as {
    $queryRawUnsafe?: unknown;
    $executeRawUnsafe?: unknown;
  };
  const queryRaw = clientRecord.$queryRawUnsafe;
  const executeRaw = clientRecord.$executeRawUnsafe;
  if (typeof queryRaw !== "function" && typeof executeRaw !== "function") {
    return Promise.resolve();
  }

  const task = (async () => {
    for (const { statement, mode } of SQLITE_PRAGMA_STATEMENTS) {
      const runner = mode === "query" ? queryRaw : executeRaw;
      if (typeof runner !== "function") continue;
      try {
        await (runner as (query: string) => Promise<unknown>).call(client, statement);
      } catch (error) {
        console.warn(
          "[db] SQLite PRAGMA 初始化失败",
          statement,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  })();
  pragmaInitializations.set(client, task);
  return task;
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (isFileSqliteDatabaseUrl()) {
  void initializeSqlitePragmas(prisma);
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
