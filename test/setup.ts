import { afterAll, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

afterAll(async () => {
  await prisma.$disconnect();
});
