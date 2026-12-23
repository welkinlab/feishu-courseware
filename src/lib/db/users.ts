import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { type UserRow, toUserRow } from "@/lib/db/models";

/** 统计当前可登录的读者数量，用于后台概览。 */
export async function countActiveReaders() {
  return prisma.user.count({
    where: { role: "READER", disabledAt: null },
  });
}

/** 后台白名单列表：管理员排在最前，其余按创建时间倒序。 */
export async function listUsers(): Promise<UserRow[]> {
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });
  return users.map(toUserRow);
}

export function findUserByPhone(phone: string) {
  return prisma.user.findUnique({ where: { phone } });
}

export function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

/** OTP 登录只允许未停用的白名单用户。 */
export function findActiveUserByPhone(phone: string) {
  return prisma.user.findFirst({
    where: { phone, disabledAt: null },
  });
}

export async function createReader(phone: string) {
  const now = BigInt(Date.now());
  return prisma.user.create({
    data: {
      id: randomUUID(),
      phone,
      role: "READER",
      createdAt: now,
      updatedAt: now,
    },
  });
}

/** 停用用户时在同一事务内删除其全部会话。 */
export async function setUserDisabled(id: string, disabled: boolean) {
  const now = BigInt(Date.now());
  if (!disabled) {
    return prisma.user.update({
      where: { id },
      data: { disabledAt: null, updatedAt: now },
    });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { disabledAt: now, updatedAt: now },
    }),
    prisma.session.deleteMany({ where: { userId: id } }),
  ]);
}

export async function markUserLogin(id: string, now: number) {
  await prisma.user.update({
    where: { id },
    data: { lastLoginAt: BigInt(now), updatedAt: BigInt(now) },
  });
}
