import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestUser, prisma, resetDatabase } from "@/test/db";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  revalidatePath: vi.fn(),
  listArticles: vi.fn(),
  saveVisibility: vi.fn(),
  saveSiteSettings: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/content/feishu-articles", () => ({
  listPublishedArticles: mocks.listArticles,
}));
vi.mock("@/lib/content/article-visibility", () => ({
  saveArticleVisibility: mocks.saveVisibility,
}));
vi.mock("@/lib/content/site-settings", () => ({
  saveSiteSettings: mocks.saveSiteSettings,
}));

import {
  addPhoneAction,
  setArticleVisibilityAction,
  togglePhoneAction,
  updateSiteSettingsAction,
} from "@/actions/admin";

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(async () => {
  await resetDatabase();
  mocks.requireAdmin.mockReset().mockResolvedValue({
    id: "admin",
    phone: "13800138000",
    role: "ADMIN",
  });
  mocks.revalidatePath.mockReset();
  mocks.listArticles.mockReset().mockResolvedValue([]);
  mocks.saveVisibility.mockReset();
  mocks.saveSiteSettings.mockReset();
});

describe("addPhoneAction", () => {
  it("拒绝无效手机号", async () => {
    const result = await addPhoneAction({}, formData({ phone: "123" }));

    expect(result).toEqual({ error: "请输入有效的中国大陆手机号" });
    await expect(prisma.user.count()).resolves.toBe(0);
  });

  it("拒绝重复手机号", async () => {
    await createTestUser({ phone: "13900139000" });

    const result = await addPhoneAction({}, formData({ phone: "139 0013 9000" }));

    expect(result).toEqual({ error: "该手机号已在白名单中" });
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it("规范化手机号并创建读者", async () => {
    const result = await addPhoneAction({}, formData({ phone: "+86 139-0013-9000" }));

    expect(result).toEqual({ success: "手机号已加入白名单" });
    const user = await prisma.user.findUniqueOrThrow({
      where: { phone: "13900139000" },
    });
    expect(user.role).toBe("READER");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/whitelist");
  });

  it("没有管理员权限时不写数据库", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("redirect:/"));

    await expect(
      addPhoneAction({}, formData({ phone: "13900139000" })),
    ).rejects.toThrow("redirect:/");
    await expect(prisma.user.count()).resolves.toBe(0);
  });
});

describe("togglePhoneAction", () => {
  it("停用读者并删除其会话", async () => {
    const user = await createTestUser({ phone: "13900139000" });
    await prisma.session.create({
      data: {
        tokenHash: "reader-session",
        userId: user.id,
        expiresAt: BigInt(Date.now() + 60_000),
        createdAt: BigInt(Date.now()),
        lastSeenAt: BigInt(Date.now()),
      },
    });

    await togglePhoneAction(formData({ id: user.id }));

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.disabledAt).not.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/whitelist");
  });

  it("恢复已停用读者", async () => {
    const user = await createTestUser({ phone: "13900139000", disabled: true });

    await togglePhoneAction(formData({ id: user.id }));

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.disabledAt).toBeNull();
  });

  it("不会停用管理员", async () => {
    const admin = await createTestUser({
      phone: "13800138000",
      role: "ADMIN",
    });

    await togglePhoneAction(formData({ id: admin.id }));

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(updated.disabledAt).toBeNull();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("忽略不存在的用户", async () => {
    await expect(
      togglePhoneAction(formData({ id: "missing" })),
    ).resolves.toBeUndefined();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe("setArticleVisibilityAction", () => {
  it("只接受当前文章列表中的 id", async () => {
    mocks.listArticles.mockResolvedValue([
      {
        id: "article-1",
        slug: "article-1",
        title: "文章",
        summary: "",
        docUrl: "https://example.feishu.cn/docx/token",
        publishedAt: 0,
      },
    ]);

    await setArticleVisibilityAction(
      formData({ articleId: "article-1", isPublic: "false" }),
    );
    expect(mocks.saveVisibility).toHaveBeenCalledWith("article-1", false);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");

    mocks.saveVisibility.mockClear();
    await setArticleVisibilityAction(
      formData({ articleId: "missing", isPublic: "true" }),
    );
    expect(mocks.saveVisibility).not.toHaveBeenCalled();
  });

  it("isPublic 只有字符串 true 才视为公开", async () => {
    mocks.listArticles.mockResolvedValue([
      {
        id: "article-1",
        slug: "article-1",
        title: "文章",
        summary: "",
        docUrl: "https://example.feishu.cn/docx/token",
        publishedAt: 0,
      },
    ]);

    await setArticleVisibilityAction(
      formData({ articleId: "article-1", isPublic: "true" }),
    );
    expect(mocks.saveVisibility).toHaveBeenCalledWith("article-1", true);
  });
});

describe("updateSiteSettingsAction", () => {
  it("校验空白或超长的站点名称与副标题", async () => {
    await expect(
      updateSiteSettingsAction({}, formData({ siteName: "   ", siteSubtitle: "" })),
    ).resolves.toEqual({ error: "请输入站点名称" });

    await expect(
      updateSiteSettingsAction({}, formData({ siteName: "a".repeat(41), siteSubtitle: "" })),
    ).resolves.toEqual({ error: "站点名称不能超过 40 个字符" });

    await expect(
      updateSiteSettingsAction({}, formData({ siteName: "有效名", siteSubtitle: "a".repeat(25) })),
    ).resolves.toEqual({ error: "副标题不能超过 24 个字符" });

    expect(mocks.saveSiteSettings).not.toHaveBeenCalled();
  });

  it("保存站点设置并刷新全站缓存", async () => {
    const result = await updateSiteSettingsAction(
      {},
      formData({ siteName: "  AI 实战课  ", siteSubtitle: "  进阶版  " }),
    );

    expect(result).toEqual({ success: "站点设置已保存" });
    expect(mocks.saveSiteSettings).toHaveBeenCalledWith({
      siteName: "AI 实战课",
      siteSubtitle: "进阶版",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin");
  });
});
