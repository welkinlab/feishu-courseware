import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { initializeSqlitePragmas, prisma } from "@/lib/db/prisma";

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

beforeAll(async () => {
  await initializeSqlitePragmas(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});
