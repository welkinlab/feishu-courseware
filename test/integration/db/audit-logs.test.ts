import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "@/test/db";
import { countAuditLogs, listAuditLogs, recordAuditLog } from "@/lib/db/audit-logs";

beforeEach(async () => {
  await resetDatabase();
});

describe("audit log queries", () => {
  it("写入并按时间倒序分页读取操作日志", async () => {
    await recordAuditLog({
      actorId: "admin-1",
      actorPhone: "13800138000",
      actorRole: "ADMIN",
      action: "WHITELIST_ADD",
      targetType: "USER",
      targetId: "u-1",
      targetLabel: "13900139000",
      detail: { role: "READER", expiresAt: Date.UTC(2029, 11, 24) },
      createdAt: 1000,
    });
    await recordAuditLog({
      actorId: "u-1",
      actorPhone: "13900139000",
      actorRole: "READER",
      action: "USER_LOGIN",
      targetType: "USER",
      targetId: "u-1",
      targetLabel: "13900139000",
      detail: { ip: "127.0.0.1" },
      createdAt: 2000,
    });

    await expect(countAuditLogs()).resolves.toBe(2);

    const all = await listAuditLogs();
    expect(all).toHaveLength(2);
    expect(all[0]?.action).toBe("USER_LOGIN");
    expect(all[0]?.detail).toEqual({ ip: "127.0.0.1" });
    expect(all[1]?.action).toBe("WHITELIST_ADD");

    const paged = await listAuditLogs({ limit: 1, offset: 1 });
    expect(paged).toHaveLength(1);
    expect(paged[0]?.action).toBe("WHITELIST_ADD");
  });
});
