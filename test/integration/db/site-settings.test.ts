import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDatabase } from "@/test/db";
import {
  loadSiteSettings,
  resetSiteSettingsCacheForTests,
  saveSiteSettings,
} from "@/lib/content/site-settings";
import { DEFAULT_SITE_SETTINGS, getSiteBadgeChar } from "@/lib/site";

beforeEach(async () => {
  resetSiteSettingsCacheForTests();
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

  it("缓存命中期间复用结果，过期后重新读取数据库", async () => {
    const base = 1_800_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(base);

    await expect(loadSiteSettings()).resolves.toEqual(DEFAULT_SITE_SETTINGS);

    await saveSiteSettings({ siteName: "外部变更", siteSubtitle: "不应立刻命中" });
    // saveSiteSettings 会立即更新进程内缓存。
    await expect(loadSiteSettings()).resolves.toEqual({
      siteName: "外部变更",
      siteSubtitle: "不应立刻命中",
    });

    const { prisma } = await import("@/test/db");
    await prisma.siteSetting.upsert({
      where: { key: "site_name" },
      create: { key: "site_name", value: "数据库直写", updatedAt: BigInt(base) },
      update: { value: "数据库直写", updatedAt: BigInt(base) },
    });
    await expect(loadSiteSettings()).resolves.toMatchObject({ siteName: "外部变更" });

    vi.mocked(Date.now).mockReturnValue(base + 61_000);
    await expect(loadSiteSettings()).resolves.toMatchObject({ siteName: "数据库直写" });
  });
});
