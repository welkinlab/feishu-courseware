import { randomUUID } from "node:crypto";
import { computeExpiryTimestamp } from "@/lib/auth/membership";
import { prisma } from "@/lib/db/prisma";
import { type UserRole, type UserRow, toUserRow } from "@/lib/db/models";

/** 统计当前可登录的有效读者数量（未停用且未过期），用于后台概览。 */
export async function countActiveReaders(now: number = Date.now()) {
  return prisma.user.count({
    where: {
      role: "READER",
      disabledAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: BigInt(now) } }],
    },
  });
}

/** 统计当前启用态管理员人数，用于防止系统失去全部管理员。 */
export async function countActiveAdmins() {
  return prisma.user.count({
    where: { role: "ADMIN", disabledAt: null },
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

/** OTP 登录只允许未停用且在有效期内的白名单用户（管理员永不过期）。 */
export function findActiveUserByPhone(phone: string, now: number = Date.now()) {
  return prisma.user.findFirst({
    where: {
      phone,
      disabledAt: null,
      OR: [
        { role: "ADMIN" },
        { expiresAt: null },
        { expiresAt: { gt: BigInt(now) } },
      ],
    },
  });
}

/** 创建白名单用户（读者默认 3 年有效期，管理员始终永久有效）。 */
export async function createWhitelistUser(options: {
  phone: string;
  role?: UserRole;
  expiresAt?: number | null;
}) {
  const nowMs = Date.now();
  const now = BigInt(nowMs);
  const role: UserRole = options.role === "ADMIN" ? "ADMIN" : "READER";
  const resolvedExpiry =
    role === "ADMIN"
      ? null
      : options.expiresAt !== undefined
        ? options.expiresAt
        : computeExpiryTimestamp(nowMs);

  return prisma.user.create({
    data: {
      id: randomUUID(),
      phone: options.phone,
      role,
      expiresAt: resolvedExpiry === null ? null : BigInt(resolvedExpiry),
      createdAt: now,
      updatedAt: now,
    },
  });
}

/** 兼容旧调用：创建一个默认 3 年有效期的读者。 */
export async function createReader(phone: string, expiresAt?: number | null) {
  return createWhitelistUser({ phone, role: "READER", expiresAt });
}

export type UpdateWhitelistUserResult =
  | {
      ok: true;
      previous: UserRow;
      updated: UserRow;
      sessionsRevoked: boolean;
    }
  | {
      ok: false;
      code: "NOT_FOUND" | "PHONE_TAKEN" | "LAST_ADMIN";
      error: string;
    };

/**
 * 原子更新白名单用户的手机号、角色与有效期。
 * 若手机号变化、由管理员降级为读者或新有效期已过期，则在同一事务内清空其全部会话。
 */
export async function updateWhitelistUser(
  id: string,
  changes: {
    phone: string;
    role: UserRole;
    expiresAt: number | null;
  },
): Promise<UpdateWhitelistUserResult> {
  const nowMs = Date.now();
  const now = BigInt(nowMs);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id } });
    if (!existing) {
      return { ok: false, code: "NOT_FOUND", error: "未找到该用户" };
    }

    if (changes.phone !== existing.phone) {
      const conflict = await tx.user.findUnique({ where: { phone: changes.phone } });
      if (conflict && conflict.id !== id) {
        return { ok: false, code: "PHONE_TAKEN", error: "该手机号已在白名单中" };
      }
    }

    const demotingAdmin = existing.role === "ADMIN" && changes.role === "READER";
    if (demotingAdmin && existing.disabledAt === null) {
      const activeAdmins = await tx.user.count({
        where: { role: "ADMIN", disabledAt: null },
      });
      if (activeAdmins <= 1) {
        return { ok: false, code: "LAST_ADMIN", error: "系统至少需要保留一名启用态管理员" };
      }
    }

    const nextExpiresAt =
      changes.role === "ADMIN"
        ? null
        : changes.expiresAt === null
          ? null
          : BigInt(changes.expiresAt);

    const updated = await tx.user.update({
      where: { id },
      data: {
        phone: changes.phone,
        role: changes.role,
        expiresAt: nextExpiresAt,
        updatedAt: now,
      },
    });

    const phoneChanged = changes.phone !== existing.phone;
    const nowExpired =
      changes.role === "READER" &&
      nextExpiresAt !== null &&
      nextExpiresAt <= now;
    const shouldRevokeSessions = phoneChanged || demotingAdmin || nowExpired;

    if (shouldRevokeSessions) {
      await tx.session.deleteMany({ where: { userId: id } });
    }

    return {
      ok: true,
      previous: toUserRow(existing),
      updated: toUserRow(updated),
      sessionsRevoked: shouldRevokeSessions,
    };
  });
}

/** 停用用户时在同一事务内校验管理员保底人数并删除其全部会话。 */
export async function setUserDisabled(
  id: string,
  disabled: boolean,
): Promise<{ ok: true } | { ok: false; code: "NOT_FOUND" | "LAST_ADMIN"; error: string }> {
  const now = BigInt(Date.now());
  if (!disabled) {
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return { ok: false, code: "NOT_FOUND", error: "未找到该用户" };
    await prisma.user.update({
      where: { id },
      data: { disabledAt: null, updatedAt: now },
    });
    return { ok: true };
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id } });
    if (!existing) {
      return { ok: false, code: "NOT_FOUND", error: "未找到该用户" };
    }
    if (existing.role === "ADMIN" && existing.disabledAt === null) {
      const activeAdmins = await tx.user.count({
        where: { role: "ADMIN", disabledAt: null },
      });
      if (activeAdmins <= 1) {
        return { ok: false, code: "LAST_ADMIN", error: "系统至少需要保留一名启用态管理员" };
      }
    }

    await tx.user.update({
      where: { id },
      data: { disabledAt: now, updatedAt: now },
    });
    await tx.session.deleteMany({ where: { userId: id } });
    return { ok: true };
  });
}

export async function markUserLogin(id: string, now: number) {
  await prisma.user.update({
    where: { id },
    data: { lastLoginAt: BigInt(now), updatedAt: BigInt(now) },
  });
}
