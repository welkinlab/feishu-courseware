import { describe, expect, it } from "vitest";
import { safeInternalPath, safeNextPath } from "@/lib/auth/redirect";

describe("safeInternalPath", () => {
  it.each([
    ["/", "/"],
    ["/?article=abc", "/?article=abc"],
    ["/admin/whitelist?tab=active", "/admin/whitelist?tab=active"],
    ["/?article=abc#section", "/?article=abc#section"],
  ])("保留同源路径 %s", (input, expected) => {
    expect(safeInternalPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.example/",
    "//evil.example/",
    "/\\evil.example/",
    "javascript:alert(1)",
    "user:pass@/admin",
    "",
    null,
  ])("拒绝外部或空跳转 %s", (input) => {
    expect(safeInternalPath(input)).toBe("/");
  });

  it("相对路径规范化为站内绝对路径", () => {
    expect(safeInternalPath("admin")).toBe("/admin");
  });

  it("支持自定义兜底路径", () => {
    expect(safeInternalPath("https://evil.example/", "/fallback")).toBe("/fallback");
  });
});

describe("safeNextPath", () => {
  it("管理员可以进入后台", () => {
    expect(safeNextPath("/admin/whitelist", "ADMIN")).toBe("/admin/whitelist");
  });

  it("读者不能进入后台", () => {
    expect(safeNextPath("/admin", "READER")).toBe("/");
    expect(safeNextPath("/admin/whitelist?x=1", "READER")).toBe("/");
    expect(safeNextPath("/admin?x=1", "READER")).toBe("/");
  });

  it("读者可以进入普通页面", () => {
    expect(safeNextPath("/?article=abc", "READER")).toBe("/?article=abc");
  });

  it("外部地址回退到角色默认页", () => {
    expect(safeNextPath("//evil.example", "READER")).toBe("/");
    expect(safeNextPath("//evil.example", "ADMIN")).toBe("/admin");
  });
});
