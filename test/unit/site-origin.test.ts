import { afterEach, describe, expect, it, vi } from "vitest";
import { isTrustedSiteOrigin } from "@/lib/site-origin";

afterEach(() => {
  vi.unstubAllEnvs();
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
