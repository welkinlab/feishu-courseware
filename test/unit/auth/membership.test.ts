import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeExpiryTimestamp,
  formatDateInputValue,
  isInitialAdminPhone,
  isUserExpired,
  parseExpiryDateInput,
  resolveExpiryFromForm,
} from "@/lib/auth/membership";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("membership helpers", () => {
  it("按日历年计算默认 3 年有效期并处理闰年 2 月 29 日边界", () => {
    const leapDay = new Date(2024, 1, 29, 10, 0, 0).getTime();
    const afterThreeYears = new Date(computeExpiryTimestamp(leapDay, 3));
    expect(afterThreeYears.getFullYear()).toBe(2027);
    expect(afterThreeYears.getMonth()).toBe(1);
    expect(afterThreeYears.getDate()).toBe(28);
    expect(afterThreeYears.getHours()).toBe(23);
  });

  it("校验 YYYY-MM-DD 日期输入并拒绝非法日期", () => {
    const valid = parseExpiryDateInput("2029-12-24");
    expect(valid).not.toBeNull();
    expect(formatDateInputValue(valid)).toBe("2029-12-24");

    expect(parseExpiryDateInput("2029-02-30")).toBeNull();
    expect(parseExpiryDateInput("not-a-date")).toBeNull();
    expect(formatDateInputValue(null)).toBe("");
  });

  it("解析表单有效期选项", () => {
    const base = new Date(2026, 11, 24, 12, 0, 0).getTime();
    expect(resolveExpiryFromForm("permanent", "", base)).toEqual({
      ok: true,
      expiresAt: null,
    });
    const threeYears = resolveExpiryFromForm("3y", "", base);
    expect(threeYears.ok).toBe(true);
    if (threeYears.ok) {
      expect(formatDateInputValue(threeYears.expiresAt)).toBe("2029-12-24");
    }
    expect(resolveExpiryFromForm("custom", "bad", base)).toEqual({
      ok: false,
      error: "请选择有效的到期日期",
    });
    expect(resolveExpiryFromForm("unknown", "", base)).toEqual({
      ok: false,
      error: "不支持的有效期选项",
    });
  });

  it("管理员和永久用户永不过期，过期读者返回 true", () => {
    const now = Date.UTC(2026, 11, 24);
    expect(isUserExpired({ role: "ADMIN", expires_at: now - 1000 }, now)).toBe(false);
    expect(isUserExpired({ role: "READER", expires_at: null }, now)).toBe(false);
    expect(isUserExpired({ role: "READER", expires_at: now + 1000 }, now)).toBe(false);
    expect(isUserExpired({ role: "READER", expires_at: now - 1 }, now)).toBe(true);
  });

  it("识别受保护的初始管理员手机号", () => {
    vi.stubEnv("ADMIN_PHONE", "13800138888");
    expect(isInitialAdminPhone("13800138888")).toBe(true);
    expect(isInitialAdminPhone("+86 138 0013 8888")).toBe(true);
    expect(isInitialAdminPhone("13900139000")).toBe(false);
  });
});
