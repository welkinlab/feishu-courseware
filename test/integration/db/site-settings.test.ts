import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabase } from "@/test/db";
import { loadSiteSettings, saveSiteSettings } from "@/lib/content/site-settings";
import { DEFAULT_SITE_SETTINGS, getSiteBadgeChar } from "@/lib/site";

beforeEach(async () => {
  await resetDatabase();
});

describe("site-settings", () => {
  it("未配置时返回默认站点设置", async () => {
    await expect(loadSiteSettings()).resolves.toEqual(DEFAULT_SITE_SETTINGS);
  });

  it("支持保存并读取自定义站点名称与副标题", async () => {
    await saveSiteSettings({ siteName: "  AI 编程实战营  ", siteSubtitle: "  进阶课  " });

    await expect(loadSiteSettings()).resolves.toEqual({
      siteName: "AI 编程实战营",
      siteSubtitle: "进阶课",
    });

    await saveSiteSettings({ siteName: "AI 编程实战营", siteSubtitle: "" });
    await expect(loadSiteSettings()).resolves.toEqual({
      siteName: "AI 编程实战营",
      siteSubtitle: "",
    });
  });

  it("拒绝空名称或超长文本", async () => {
    await expect(
      saveSiteSettings({ siteName: "   ", siteSubtitle: "" }),
    ).rejects.toThrow("站点名称");
    await expect(
      saveSiteSettings({ siteName: "a".repeat(41), siteSubtitle: "" }),
    ).rejects.toThrow("站点名称");
    await expect(
      saveSiteSettings({ siteName: "正常名称", siteSubtitle: "a".repeat(25) }),
    ).rejects.toThrow("副标题");
  });

  it("正确提取品牌徽标字符", () => {
    expect(getSiteBadgeChar("予成WorkBuddy实战")).toBe("予");
    expect(getSiteBadgeChar(" feishu course ")).toBe("F");
    expect(getSiteBadgeChar("   ")).toBe("课");
  });
});
