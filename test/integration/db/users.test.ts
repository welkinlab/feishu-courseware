import { beforeEach, describe, expect, it } from "vitest";
import { createTestUser, prisma, resetDatabase } from "@/test/db";
import {
  countActiveReaders,
  createReader,
  findActiveUserByPhone,
  findUserById,
  findUserByPhone,
  listUsers,
  markUserLogin,
  setUserDisabled,
} from "@/lib/db/users";

beforeEach(async () => {
  await resetDatabase();
});

describe("user queries", () => {
  it("只统计未停用且未过期的读者", async () => {
    await createTestUser({ phone: "13800000001", role: "ADMIN" });
    await createTestUser({ phone: "13800000002", expiresAt: Date.now() + 86_400_000 });
    await createTestUser({ phone: "13800000003", disabled: true });
    await createTestUser({ phone: "13800000004", expiresAt: Date.now() - 1000 });

    await expect(countActiveReaders()).resolves.toBe(1);
  });

  it("后台列表把管理员排在最前，读者按创建时间倒序", async () => {
    await createTestUser({
      phone: "13800000001",
      role: "ADMIN",
      createdAt: 1000,
    });
    await createTestUser({
      phone: "13800000002",
      createdAt: 2000,
    });
    await createTestUser({
      phone: "13800000003",
      createdAt: 3000,
    });

    const users = await listUsers();
    expect(users.map((user) => user.phone)).toEqual([
      "13800000001",
      "13800000003",
      "13800000002",
    ]);
    expect(users.every((user) => typeof user.created_at === "number")).toBe(true);
  });

  it("按手机号和 id 查询用户", async () => {
    const user = await createTestUser({ phone: "13800000002" });

    await expect(findUserByPhone("13800000002")).resolves.toMatchObject({
      id: user.id,
    });
    await expect(findUserByPhone("13800000009")).resolves.toBeNull();
    await expect(findUserById(user.id)).resolves.toMatchObject({
      phone: "13800000002",
    });
  });

  it("OTP 登录只返回未停用的用户", async () => {
    await createTestUser({ phone: "13800000002", disabled: true });
    await createTestUser({ phone: "13800000003" });

    await expect(findActiveUserByPhone("13800000002")).resolves.toBeNull();
    await expect(findActiveUserByPhone("13800000003")).resolves.not.toBeNull();
  });
});

describe("user mutations", () => {
  it("创建读者并写入时间戳", async () => {
    const user = await createReader("13900139000");

    expect(user.role).toBe("READER");
    expect(user.phone).toBe("13900139000");
    expect(user.disabledAt).toBeNull();
    expect(Number(user.createdAt)).toBeGreaterThan(0);
  });

  it("停用用户时删除其全部会话，恢复后保留账号", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    await prisma.session.create({
      data: {
        tokenHash: "session-a",
        userId: user.id,
        expiresAt: BigInt(Date.now() + 60_000),
        createdAt: BigInt(Date.now()),
        lastSeenAt: BigInt(Date.now()),
      },
    });

    await setUserDisabled(user.id, true);

    const disabled = await findUserById(user.id);
    expect(disabled?.disabledAt).not.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);

    await setUserDisabled(user.id, false);
    const enabled = await findUserById(user.id);
    expect(enabled?.disabledAt).toBeNull();
  });

  it("记录最近登录时间", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    const loginAt = Date.now();

    await markUserLogin(user.id, loginAt);

    const updated = await findUserById(user.id);
    expect(Number(updated?.lastLoginAt)).toBe(loginAt);
    expect(Number(updated?.updatedAt)).toBe(loginAt);
  });
});
