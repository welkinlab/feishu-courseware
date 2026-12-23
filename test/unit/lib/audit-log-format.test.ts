import { describe, expect, it } from "vitest";
import {
  formatAuditDetail,
  formatDateTime,
  getAuditActionMeta,
} from "@/lib/audit-log-format";
import type { AuditAction, AuditLogRow } from "@/lib/db/models";

function makeLog(action: AuditAction, detail: Record<string, unknown> = {}): AuditLogRow {
  return {
    id: "log-1",
    actor_id: "admin-1",
    actor_phone: "13800138000",
    actor_role: "ADMIN",
    action,
    target_type: "USER",
    target_id: "u-1",
    target_label: "13900139000",
    detail,
    created_at: new Date(2026, 11, 24, 9, 5).getTime(),
  };
}

describe("audit-log-format", () => {
  it("格式化全部动作详情文本", () => {
    expect(formatAuditDetail(makeLog("WHITELIST_ADD", { role: "ADMIN" }))).toBe("管理员 · 永久");
    expect(
      formatAuditDetail(makeLog("WHITELIST_ADD", { role: "READER", expiresAt: null })),
    ).toBe("读者 · 有效期至 永久");
    expect(
      formatAuditDetail(
        makeLog("WHITELIST_CHANGE_PHONE", { from: "13900139000", to: "13900139001" }),
      ),
    ).toBe("13900139000 → 13900139001");
    expect(
      formatAuditDetail(makeLog("WHITELIST_UPDATE_ROLE", { from: "READER", to: "ADMIN" })),
    ).toBe("读者 → 管理员");
    expect(
      formatAuditDetail(
        makeLog("WHITELIST_UPDATE_EXPIRY", { from: null, to: Date.UTC(2029, 11, 24) }),
      ),
    ).toContain("永久 → ");
    expect(formatAuditDetail(makeLog("WHITELIST_DISABLE"))).toBe("停用并注销现有会话");
    expect(formatAuditDetail(makeLog("WHITELIST_ENABLE"))).toBe("恢复登录权限");
    expect(formatAuditDetail(makeLog("ARTICLE_VISIBILITY_CHANGE", { isPublic: false }))).toBe(
      "设为会员",
    );
    expect(
      formatAuditDetail(
        makeLog("SITE_SETTINGS_UPDATE", { siteName: "新站点", siteSubtitle: "副标题" }),
      ),
    ).toBe("新站点 · 副标题");
    expect(formatAuditDetail(makeLog("USER_LOGIN", { ip: "10.0.0.1" }))).toBe(
      "验证码登录 · 10.0.0.1",
    );
    expect(formatAuditDetail(makeLog("USER_LOGIN", { ip: "unknown" }))).toBe("验证码登录");
    expect(formatAuditDetail(makeLog("USER_LOGOUT"))).toBe("主动退出会话");
  });

  it("返回动作分类元信息与时间戳格式", () => {
    expect(getAuditActionMeta("WHITELIST_DISABLE")).toEqual({
      label: "停用用户",
      category: "whitelist",
      tone: "danger",
    });
    expect(getAuditActionMeta("USER_LOGOUT").category).toBe("auth");
    expect(formatDateTime(new Date(2026, 11, 24, 9, 5).getTime())).toBe("2026/12/24 09:05");
  });
});
