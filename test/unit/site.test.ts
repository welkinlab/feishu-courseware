import { afterEach, describe, expect, it, vi } from "vitest";
import { getSiteBadgeChar, isTrustedSiteOrigin, sanitizeFeishuDocHost } from "@/lib/site";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getSiteBadgeChar", () => {
  it("提取站点名称首字符并对英文字母大写，空白时回退默认值", () => {
    expect(getSiteBadgeChar("飞书实战课件")).toBe("飞");
    expect(getSiteBadgeChar(" feishu course ")).toBe("F");
    expect(getSiteBadgeChar("   ")).toBe("课");
  });
});

describe("isTrustedSiteOrigin", () => {
  it("开发环境信任两个本地地址", () => {
    vi.stubEnv("SITE_ORIGIN", "");
    expect(isTrustedSiteOrigin("http://localhost:3001")).toBe(true);
    expect(isTrustedSiteOrigin("http://127.0.0.1:3001")).toBe(true);
    expect(isTrustedSiteOrigin("http://localhost:3002")).toBe(false);
    expect(isTrustedSiteOrigin("https://evil.example")).toBe(false);
  });

  it("配置 SITE_ORIGIN 后只信任该来源", () => {
    vi.stubEnv("SITE_ORIGIN", "https://course.example.com/");
    expect(isTrustedSiteOrigin("https://course.example.com")).toBe(true);
    expect(isTrustedSiteOrigin("http://course.example.com")).toBe(false);
    expect(isTrustedSiteOrigin("https://course.example.com.evil.test")).toBe(false);
  });

  it("拒绝非 http(s) 的 SITE_ORIGIN", () => {
    vi.stubEnv("SITE_ORIGIN", "ftp://course.example.com");
    expect(() => isTrustedSiteOrigin("https://course.example.com")).toThrow(
      "SITE_ORIGIN 必须是 http(s) 地址",
    );
  });

  it("生产环境缺少 SITE_ORIGIN 时拒绝启动签名", () => {
    vi.stubEnv("SITE_ORIGIN", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => isTrustedSiteOrigin("https://course.example.com")).toThrow(
      "生产环境必须配置 SITE_ORIGIN",
    );
  });
});

describe("sanitizeFeishuDocHost", () => {
  it("接受合法主机名并规范化为小写", () => {
    expect(sanitizeFeishuDocHost("your-tenant.feishu.cn")).toBe("your-tenant.feishu.cn");
    expect(sanitizeFeishuDocHost(" https://Example.Feishu.cn/ ")).toBe("example.feishu.cn");
  });

  it("拒绝空白、带凭证或非法字符的输入", () => {
    expect(sanitizeFeishuDocHost(undefined)).toBeUndefined();
    expect(sanitizeFeishuDocHost("   ")).toBeUndefined();
    expect(sanitizeFeishuDocHost("user@evil.example")).toBeUndefined();
    expect(sanitizeFeishuDocHost("bad host")).toBeUndefined();
    expect(sanitizeFeishuDocHost("evil.example/\" onclick=\"x")).toBeUndefined();
  });
});
