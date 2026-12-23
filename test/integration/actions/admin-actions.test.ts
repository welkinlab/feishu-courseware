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
  updateWhitelistUserAction,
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

  it("规范化手机号并创建默认 3 年有效期的读者且写入操作日志", async () => {
    const result = await addPhoneAction({}, formData({ phone: "+86 139-0013-9000" }));

    expect(result).toEqual({ success: "手机号已加入白名单" });
    const user = await prisma.user.findUniqueOrThrow({
      where: { phone: "13900139000" },
    });
    expect(user.role).toBe("READER");
    expect(user.expiresAt).not.toBeNull();
    const expiryDate = new Date(Number(user.expiresAt));
    expect(expiryDate.getFullYear()).toBe(new Date().getFullYear() + 3);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/whitelist");

    const logs = await prisma.auditLog.findMany();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.action).toBe("WHITELIST_ADD");
    expect(logs[0]?.targetLabel).toBe("13900139000");
  });

  it("支持直接添加管理员（永久有效）或自定义有效期读者", async () => {
    const adminResult = await addPhoneAction(
      {},
      formData({ phone: "13900139010", role: "ADMIN" }),
    );
    expect(adminResult).toEqual({ success: "管理员已加入白名单" });
    const newAdmin = await prisma.user.findUniqueOrThrow({ where: { phone: "13900139010" } });
    expect(newAdmin.role).toBe("ADMIN");
    expect(newAdmin.expiresAt).toBeNull();

    const customResult = await addPhoneAction(
      {},
      formData({
        phone: "13900139011",
        role: "READER",
        expiryPreset: "custom",
        customExpiryDate: "2030-06-30",
      }),
    );
    expect(customResult).toEqual({ success: "手机号已加入白名单" });
    const customReader = await prisma.user.findUniqueOrThrow({
      where: { phone: "13900139011" },
    });
    expect(new Date(Number(customReader.expiresAt)).getFullYear()).toBe(2030);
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

  it("不会停用受保护的初始管理员", async () => {
    const admin = await createTestUser({
      phone: "13800138000",
      role: "ADMIN",
    });

    await togglePhoneAction(formData({ id: admin.id }));

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(updated.disabledAt).toBeNull();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("支持停用非初始且非本人的其他管理员并记录日志", async () => {
    await createTestUser({ phone: "13800138000", role: "ADMIN" });
    const secondAdmin = await createTestUser({
      phone: "13900139088",
      role: "ADMIN",
    });

    await togglePhoneAction(formData({ id: secondAdmin.id }));

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: secondAdmin.id } });
    expect(updated.disabledAt).not.toBeNull();
    const logs = await prisma.auditLog.findMany({ where: { action: "WHITELIST_DISABLE" } });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.targetLabel).toBe("13900139088");
  });

  it("忽略不存在的用户", async () => {
    await expect(
      togglePhoneAction(formData({ id: "missing" })),
    ).resolves.toBeUndefined();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe("updateWhitelistUserAction", () => {
  it("变更手机号时清除旧会话并写入变更日志", async () => {
    const reader = await createTestUser({ phone: "13900139000" });
    await prisma.session.create({
      data: {
        tokenHash: "old-phone-session",
        userId: reader.id,
        expiresAt: BigInt(Date.now() + 60_000),
        createdAt: BigInt(Date.now()),
        lastSeenAt: BigInt(Date.now()),
      },
    });

    const result = await updateWhitelistUserAction(
      {},
      formData({
        id: reader.id,
        phone: "13900139555",
        role: "READER",
        expiryPreset: "keep",
      }),
    );

    expect(result).toEqual({ success: "用户信息已更新" });
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: reader.id } });
    expect(updated.phone).toBe("13900139555");
    await expect(prisma.session.count()).resolves.toBe(0);

    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: "WHITELIST_CHANGE_PHONE" },
    });
    expect(JSON.parse(log.detail)).toEqual({
      from: "13900139000",
      to: "13900139555",
    });
  });

  it("支持提升读者为管理员以及降级普通管理员并撤销其会话", async () => {
    await createTestUser({ phone: "13800138000", role: "ADMIN" });
    const reader = await createTestUser({
      phone: "13900139001",
      expiresAt: Date.now() + 86_400_000,
    });

    const promote = await updateWhitelistUserAction(
      {},
      formData({
        id: reader.id,
        phone: reader.phone,
        role: "ADMIN",
        expiryPreset: "permanent",
      }),
    );
    expect(promote).toEqual({ success: "用户信息已更新" });
    const promoted = await prisma.user.findUniqueOrThrow({ where: { id: reader.id } });
    expect(promoted.role).toBe("ADMIN");
    expect(promoted.expiresAt).toBeNull();

    await prisma.session.create({
      data: {
        tokenHash: "admin-session",
        userId: reader.id,
        expiresAt: BigInt(Date.now() + 60_000),
        createdAt: BigInt(Date.now()),
        lastSeenAt: BigInt(Date.now()),
      },
    });

    const demote = await updateWhitelistUserAction(
      {},
      formData({
        id: reader.id,
        phone: reader.phone,
        role: "READER",
        expiryPreset: "3y",
      }),
    );
    expect(demote).toEqual({ success: "用户信息已更新" });
    const demoted = await prisma.user.findUniqueOrThrow({ where: { id: reader.id } });
    expect(demoted.role).toBe("READER");
    expect(demoted.expiresAt).not.toBeNull();
    await expect(prisma.session.count()).resolves.toBe(0);

    const roleLogs = await prisma.auditLog.findMany({
      where: { action: "WHITELIST_UPDATE_ROLE" },
      orderBy: { createdAt: "asc" },
    });
    expect(roleLogs).toHaveLength(2);
  });

  it("普通管理员只能添加和编辑普通用户，不能添加管理员或把普通用户升级为管理员", async () => {
    const initialAdmin = await createTestUser({
      phone: "13800138000",
      role: "ADMIN",
    });
    const regularAdmin = await createTestUser({
      phone: "13900139099",
      role: "ADMIN",
    });
    const reader = await createTestUser({
      phone: "13900139001",
      role: "READER",
    });
    mocks.requireAdmin.mockResolvedValue({
      id: regularAdmin.id,
      phone: regularAdmin.phone,
      role: "ADMIN",
    });

    // 普通管理员不能新增管理员
    await expect(
      addPhoneAction({}, formData({ phone: "13900139100", role: "ADMIN" })),
    ).resolves.toEqual({ error: "仅初始管理员可添加管理员" });

    // 普通管理员可以新增普通用户
    await expect(
      addPhoneAction({}, formData({ phone: "13900139100", role: "READER" })),
    ).resolves.toEqual({ success: "手机号已加入白名单" });

    // 普通管理员不能将普通用户升级为管理员
    await expect(
      updateWhitelistUserAction(
        {},
        formData({
          id: reader.id,
          phone: reader.phone,
          role: "ADMIN",
          expiryPreset: "permanent",
        }),
      ),
    ).resolves.toEqual({ error: "仅初始管理员可将用户升级为管理员" });

    // 普通管理员可以变更普通用户手机号
    await expect(
      updateWhitelistUserAction(
        {},
        formData({
          id: reader.id,
          phone: "13900139101",
          role: "READER",
          expiryPreset: "keep",
        }),
      ),
    ).resolves.toEqual({ success: "用户信息已更新" });

    // 普通管理员不能修改或停用管理员账号
    await expect(
      updateWhitelistUserAction(
        {},
        formData({
          id: initialAdmin.id,
          phone: initialAdmin.phone,
          role: "READER",
          expiryPreset: "3y",
        }),
      ),
    ).resolves.toEqual({ error: "仅初始管理员可管理管理员账号" });

    await togglePhoneAction(formData({ id: initialAdmin.id }));
    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: initialAdmin.id } });
    expect(unchanged.disabledAt).toBeNull();
  });

  it("初始管理员受保护，不可被降级或修改手机号", async () => {
    const initialAdmin = await createTestUser({
      phone: "13800138000",
      role: "ADMIN",
    });
    mocks.requireAdmin.mockResolvedValue({
      id: initialAdmin.id,
      phone: initialAdmin.phone,
      role: "ADMIN",
    });

    await expect(
      updateWhitelistUserAction(
        {},
        formData({
          id: initialAdmin.id,
          phone: initialAdmin.phone,
          role: "READER",
          expiryPreset: "3y",
        }),
      ),
    ).resolves.toEqual({ error: "初始管理员受保护，不可降级为读者" });

    await expect(
      updateWhitelistUserAction(
        {},
        formData({
          id: initialAdmin.id,
          phone: "13900139123",
          role: "ADMIN",
          expiryPreset: "permanent",
        }),
      ),
    ).resolves.toEqual({ error: "初始管理员手机号由环境变量配置，不可直接修改" });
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
