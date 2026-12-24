import { afterEach, describe, expect, it, vi } from "vitest";
import {
  initializeSqlitePragmas,
  isFileSqliteDatabaseUrl,
} from "@/lib/db/prisma";

const EXPECTED_PRAGMAS = [
  "PRAGMA journal_mode = WAL",
  "PRAGMA busy_timeout = 5000",
  "PRAGMA synchronous = NORMAL",
  "PRAGMA temp_store = MEMORY",
  "PRAGMA cache_size = -16000",
];
const globalPrisma = globalThis as { prisma?: unknown };

afterEach(() => {
  delete globalPrisma.prisma;
  vi.doUnmock("@prisma/client");
  vi.resetModules();
});

describe("isFileSqliteDatabaseUrl", () => {
  it("仅识别文件型 SQLite 地址", () => {
    expect(isFileSqliteDatabaseUrl("file:../data/app.sqlite")).toBe(true);
    expect(isFileSqliteDatabaseUrl(" FILE:/tmp/app.db ")).toBe(true);
    expect(isFileSqliteDatabaseUrl("file::memory:")).toBe(false);
    expect(isFileSqliteDatabaseUrl("postgresql://localhost/db")).toBe(false);
    expect(isFileSqliteDatabaseUrl("")).toBe(false);
  });
});

describe("initializeSqlitePragmas", () => {
  it("按顺序执行全部 SQLite PRAGMA，且同一客户端实例只初始化一次", async () => {
    const queries: string[] = [];
    const run = async (statement: string) => {
      queries.push(statement);
      return [];
    };
    const client = {
      $queryRawUnsafe: vi.fn(run),
      $executeRawUnsafe: vi.fn(run),
    };

    await initializeSqlitePragmas(client, "file:../data/test.sqlite");
    expect(queries).toEqual(EXPECTED_PRAGMAS);

    await initializeSqlitePragmas(client, "file:../data/test.sqlite");
    expect(queries).toEqual(EXPECTED_PRAGMAS);
    expect(client.$queryRawUnsafe).toHaveBeenCalledTimes(2);
    expect(client.$executeRawUnsafe).toHaveBeenCalledTimes(3);
  });

  it("非 SQLite 地址或缺少查询方法的测试替身安全跳过", async () => {
    const postgresClient = { $queryRawUnsafe: vi.fn(), $executeRawUnsafe: vi.fn() };
    await initializeSqlitePragmas(postgresClient, "postgresql://localhost/db");
    expect(postgresClient.$queryRawUnsafe).not.toHaveBeenCalled();
    expect(postgresClient.$executeRawUnsafe).not.toHaveBeenCalled();

    const incompleteClient = {};
    await expect(
      initializeSqlitePragmas(incompleteClient, "file:../data/test.sqlite"),
    ).resolves.toBeUndefined();

    const failingClient = {
      $queryRawUnsafe: vi.fn(async () => {
        throw new Error("no such pragma");
      }),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(
      initializeSqlitePragmas(failingClient, "file:../data/test.sqlite"),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("模块加载时对文件型 SQLite 自动初始化一次 PRAGMA", async () => {
    const queries: string[] = [];
    const run = async (statement: string) => {
      queries.push(statement);
      return [];
    };
    vi.doMock("@prisma/client", () => ({
      PrismaClient: class {
        $queryRawUnsafe = run;
        $executeRawUnsafe = run;
      },
    }));
    vi.stubEnv("DATABASE_URL", "file:../data/test.sqlite");
    delete globalPrisma.prisma;
    vi.resetModules();

    await import("@/lib/db/prisma");

    await vi.waitFor(() => expect(queries).toEqual(EXPECTED_PRAGMAS));
  });

  it("非文件型数据库加载时不执行 PRAGMA", async () => {
    const query = vi.fn(async () => []);
    const execute = vi.fn(async () => 1);
    vi.doMock("@prisma/client", () => ({
      PrismaClient: class {
        $queryRawUnsafe = query;
        $executeRawUnsafe = execute;
      },
    }));
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/db");
    delete globalPrisma.prisma;
    vi.resetModules();

    await import("@/lib/db/prisma");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(query).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });
});
