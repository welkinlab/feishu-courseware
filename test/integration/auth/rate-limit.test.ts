import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDatabase } from "@/test/db";
import { consumeRateLimit } from "@/lib/auth/rate-limit";

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("consumeRateLimit", () => {
  it("允许达到上限前放行，超过上限后拒绝", async () => {
    await expect(consumeRateLimit("phone:test", 2, 60_000)).resolves.toBe(true);
    await expect(consumeRateLimit("phone:test", 2, 60_000)).resolves.toBe(true);
    await expect(consumeRateLimit("phone:test", 2, 60_000)).resolves.toBe(false);
  });

  it("不同 bucket 互不影响", async () => {
    await consumeRateLimit("bucket-a", 1, 60_000);
    await expect(consumeRateLimit("bucket-b", 1, 60_000)).resolves.toBe(true);
  });

  it("进入下一个固定窗口后重新计数", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    await expect(consumeRateLimit("window", 1, 60_000)).resolves.toBe(true);
    await expect(consumeRateLimit("window", 1, 60_000)).resolves.toBe(false);

    vi.setSystemTime(new Date("2026-01-01T00:01:01.000Z"));
    await expect(consumeRateLimit("window", 1, 60_000)).resolves.toBe(true);
  });

  it("并发请求不会突破上限", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => consumeRateLimit("concurrent", 3, 60_000)),
    );

    expect(results.filter(Boolean)).toHaveLength(3);
  });
});
