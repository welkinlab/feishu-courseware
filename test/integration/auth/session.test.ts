import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestUser, prisma, resetDatabase } from "@/test/db";

const { cookieJar, cookieStore, cookieOptions, redirectMock } = vi.hoisted(() => {
  const jar = new Map<string, string>();
  const options = new Map<string, Record<string, unknown>>();
  const store = {
    get(name: string) {
      const value = jar.get(name);
      return value ? { name, value } : undefined;
    },
    set(name: string, value: string, opts?: Record<string, unknown>) {
      jar.set(name, value);
      if (opts) options.set(name, opts);
    },
    delete(name: string) {
      jar.delete(name);
    },
  };
  return {
    cookieJar: jar,
    cookieStore: store,
    cookieOptions: options,
    redirectMock: vi.fn((url: string) => {
      throw new Error(`redirect:${url}`);
    }),
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));
vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

import {
  createSession,
  destroySession,
  getSessionUser,
  requireAdmin,
} from "@/lib/auth/session";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function createSessionFor(userId: string) {
  await createSession(userId);
  return cookieJar.get("courseware_session")!;
}

beforeEach(async () => {
  await resetDatabase();
  cookieJar.clear();
  cookieOptions.clear();
  redirectMock.mockClear();
});

describe("createSession", () => {
  it("只把 token 写入 HttpOnly Cookie，数据库保存哈希", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const token = await createSessionFor(user.id);

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(cookieOptions.get("courseware_session")).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    expect(session?.userId).toBe(user.id);
    expect(session?.tokenHash).not.toBe(token);
  });

  it("会话与 Cookie 有效期为 30 天", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const token = await createSessionFor(user.id);

    expect(cookieOptions.get("courseware_session")).toMatchObject({
      maxAge: 30 * 24 * 60 * 60,
    });
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    expect(Number(session!.expiresAt - session!.createdAt)).toBe(
      30 * 24 * 60 * 60 * 1000,
    );
  });

  it("超过单用户并发会话上限时淘汰最早会话", async () => {
    vi.stubEnv("MAX_SESSIONS_PER_USER", "2");
    const user = await createTestUser({ phone: "13900139000" });

    const token1 = await createSessionFor(user.id);
    await prisma.session.update({
      where: { tokenHash: hashToken(token1) },
      data: { lastSeenAt: BigInt(Date.now() - 20_000), createdAt: BigInt(Date.now() - 20_000) },
    });
    const token2 = await createSessionFor(user.id);
    await prisma.session.update({
      where: { tokenHash: hashToken(token2) },
      data: { lastSeenAt: BigInt(Date.now() - 10_000), createdAt: BigInt(Date.now() - 10_000) },
    });
    const token3 = await createSessionFor(user.id);

    const remaining = await prisma.session.findMany({ where: { userId: user.id } });
    expect(remaining).toHaveLength(2);
    const hashes = new Set(remaining.map((item) => item.tokenHash));
    expect(hashes.has(hashToken(token1))).toBe(false);
    expect(hashes.has(hashToken(token2))).toBe(true);
    expect(hashes.has(hashToken(token3))).toBe(true);
    vi.unstubAllEnvs();
  });
});

describe("getSessionUser", () => {
  it("合法会话返回最小用户信息并刷新 lastSeenAt", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const token = await createSessionFor(user.id);
    const oldSeenAt = Date.now() - 10 * 60 * 1000;
    await prisma.session.update({
      where: { tokenHash: hashToken(token) },
      data: { lastSeenAt: BigInt(oldSeenAt) },
    });

    await expect(getSessionUser()).resolves.toEqual({
      id: user.id,
      phone: "13900139000",
      role: "READER",
    });
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    expect(Number(session?.lastSeenAt)).toBeGreaterThan(oldSeenAt);
  });

  it("没有 Cookie 时返回 null", async () => {
    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("过期会话返回 null", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const token = await createSessionFor(user.id);
    await prisma.session.update({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: BigInt(Date.now() - 1000) },
    });

    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("已停用用户的会话返回 null", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    await createSessionFor(user.id);
    await prisma.user.update({
      where: { id: user.id },
      data: { disabledAt: BigInt(Date.now()) },
    });

    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("会员已过期的读者会话立即返回 null", async () => {
    const user = await createTestUser({
      phone: "13900139000",
      expiresAt: Date.now() - 1000,
    });
    await createSessionFor(user.id);

    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("无效 token 返回 null", async () => {
    cookieJar.set("courseware_session", "not-a-real-token");
    await expect(getSessionUser()).resolves.toBeNull();
  });
});

describe("destroySession", () => {
  it("删除当前会话并清除 Cookie", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const token = await createSessionFor(user.id);

    await destroySession();

    await expect(
      prisma.session.findUnique({ where: { tokenHash: hashToken(token) } }),
    ).resolves.toBeNull();
    expect(cookieJar.has("courseware_session")).toBe(false);
  });

  it("没有 Cookie 时也不报错", async () => {
    await expect(destroySession()).resolves.toBeUndefined();
  });
});

describe("requireAdmin", () => {
  it("未登录跳转到登录页", async () => {
    await expect(requireAdmin()).rejects.toThrow(
      "redirect:/?login=1&next=/admin",
    );
  });

  it("普通读者跳回首页", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    await createSessionFor(user.id);

    await expect(requireAdmin()).rejects.toThrow("redirect:/");
  });

  it("管理员返回用户信息", async () => {
    const user = await createTestUser({
      phone: "13800138000",
      role: "ADMIN",
    });
    await createSessionFor(user.id);

    await expect(requireAdmin()).resolves.toEqual({
      id: user.id,
      phone: "13800138000",
      role: "ADMIN",
    });
  });
});
