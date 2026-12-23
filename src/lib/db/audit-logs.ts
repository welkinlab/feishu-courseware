import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  type AuditAction,
  type AuditLogRow,
  type AuditTargetType,
  type UserRole,
  toAuditLogRow,
} from "@/lib/db/models";

export interface RecordAuditLogInput {
  actorId: string | null;
  actorPhone: string;
  actorRole: UserRole;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  targetLabel: string;
  detail?: Record<string, unknown>;
  createdAt?: number;
}

type AuditLogClient = Pick<Prisma.TransactionClient, "auditLog">;

/** 写入一条审计日志；可传入事务 client 保证与业务变更原子落库。 */
export async function recordAuditLog(
  input: RecordAuditLogInput,
  client: AuditLogClient = prisma,
) {
  return client.auditLog.create({
    data: {
      id: randomUUID(),
      actorId: input.actorId,
      actorPhone: input.actorPhone,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      targetLabel: input.targetLabel,
      detail: JSON.stringify(input.detail ?? {}),
      createdAt: BigInt(input.createdAt ?? Date.now()),
    },
  });
}

/** 按时间倒序查询操作日志。 */
export async function listAuditLogs(options?: {
  limit?: number;
  offset?: number;
}): Promise<AuditLogRow[]> {
  const take = Math.min(Math.max(options?.limit ?? 200, 1), 500);
  const skip = Math.max(options?.offset ?? 0, 0);
  const rows = await prisma.auditLog.findMany({
    orderBy: [{ createdAt: "desc" }],
    take,
    skip,
  });
  return rows.map(toAuditLogRow);
}

/** 查询操作日志总数。 */
export async function countAuditLogs(): Promise<number> {
  return prisma.auditLog.count();
}
