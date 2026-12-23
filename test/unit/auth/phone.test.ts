import { describe, expect, it } from "vitest";
import { isValidPhone, maskPhone, normalizePhone } from "@/lib/auth/phone";

describe("normalizePhone", () => {
  it("去掉空格、连字符和 +86 前缀", () => {
    expect(normalizePhone(" +86 138-0013-8000 ")).toBe("13800138000");
  });

  it("去掉 0086 前缀", () => {
    expect(normalizePhone("0086 13900139000")).toBe("13900139000");
  });

  it("保留已经是 11 位的号码", () => {
    expect(normalizePhone("13800138000")).toBe("13800138000");
  });
});

describe("isValidPhone", () => {
  it.each(["13800138000", "19912345678", "15000000000"])("接受 %s", (phone) => {
    expect(isValidPhone(phone)).toBe(true);
  });

  it.each(["", "1380013800", "138001380000", "12800138000", "23800138000", "1380013800a"])(
    "拒绝 %s",
    (phone) => {
      expect(isValidPhone(phone)).toBe(false);
    },
  );
});

describe("maskPhone", () => {
  it("将 11 位手机号中间四位脱敏", () => {
    expect(maskPhone("13900139000")).toBe("139 **** 9000");
  });

  it("非 11 位输入保持原值", () => {
    expect(maskPhone("12345")).toBe("12345");
  });
});
