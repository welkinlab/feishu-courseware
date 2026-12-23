import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CourseArticle } from "@/lib/content/articles";
import type { SessionUser } from "@/lib/db/models";

const mocks = vi.hoisted(() => ({
  user: null as SessionUser | null,
  ip: null as string | null,
  rateAllowed: true,
  articles: [] as CourseArticle[],
  visibility: new Map<string, boolean>(),
  canRead: true,
  trusted: true,
  config: {
    appId: "cli-test",
    timestamp: 1,
    nonceStr: "nonce",
    signature: "signature",
    url: "http://localhost:3001/",
    jsApiList: ["DocsComponent"],
  },
  createConfig: vi.fn(),
  consumeRateLimit: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(async () => mocks.user),
}));
vi.mock("@/lib/auth/request", () => ({
  getClientIp: vi.fn(async () => mocks.ip),
}));
vi.mock("@/lib/auth/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
}));
vi.mock("@/lib/content/articles", () => ({
  canReadArticle: vi.fn(() => mocks.canRead),
}));
vi.mock("@/lib/content/article-visibility", () => ({
  loadArticleVisibility: vi.fn(async () => mocks.visibility),
}));
vi.mock("@/lib/content/feishu-articles", () => ({
  listPublishedArticles: vi.fn(async () => mocks.articles),
}));
vi.mock("@/lib/feishu/server", () => ({
  createFeishuConfig: mocks.createConfig,
}));
vi.mock("@/lib/site-origin", () => ({
  isTrustedSiteOrigin: vi.fn(() => mocks.trusted),
}));

import { GET } from "@/app/api/feishu/config/route";

function article(index: number): CourseArticle {
  return {
    id: `article-${index}`,
    slug: `article-${index}`,
    title: `文章 ${index}`,
    summary: "",
    docUrl: `https://example.feishu.cn/docx/token-${index}`,
    publishedAt: 0,
  };
}

function request(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return new Request(`http://localhost:3001/api/feishu/config?${query}`);
}

beforeEach(() => {
  mocks.user = null;
  mocks.ip = null;
  mocks.rateAllowed = true;
  mocks.articles = [article(0), article(1)];
  mocks.visibility = new Map();
  mocks.canRead = true;
  mocks.trusted = true;
  mocks.createConfig.mockReset().mockResolvedValue(mocks.config);
  mocks.consumeRateLimit.mockReset().mockImplementation(async () => mocks.rateAllowed);
});

describe("GET /api/feishu/config", () => {
  it("缺少页面 URL 或文章标识时返回 400", async () => {
    const response = await GET(request({}));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "缺少页面 URL 或文章标识" });
  });

  it("拒绝不受信任的页面来源", async () => {
    mocks.trusted = false;
    const response = await GET(request({ article: "article-0", url: "https://evil.example/" }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "页面 URL 来源不受信任" });
    expect(mocks.createConfig).not.toHaveBeenCalled();
  });

  it("拒绝非首页路径的签名请求", async () => {
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/admin" }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "页面 URL 路径无效" });
    expect(mocks.createConfig).not.toHaveBeenCalled();
  });

  it("触发 IP 限流时返回 429", async () => {
    mocks.ip = "203.0.113.9";
    mocks.rateAllowed = false;
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({ error: "请求过于频繁，请稍后再试" });
    expect(mocks.consumeRateLimit).toHaveBeenCalledWith(
      "feishu-config:ip:203.0.113.9:1m",
      60,
      60_000,
    );
    expect(mocks.createConfig).not.toHaveBeenCalled();
  });

  it("触发用户维度限流时返回 429", async () => {
    mocks.user = { id: "reader-1", phone: "13900139000", role: "READER" };
    mocks.rateAllowed = false;
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(429);
    expect(mocks.consumeRateLimit).toHaveBeenCalledWith(
      "feishu-config:user:reader-1:1m",
      60,
      60_000,
    );
  });

  it("文章不存在时返回 404", async () => {
    const response = await GET(
      request({ article: "missing", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "文章不存在" });
  });

  it("匿名访客访问受限文章返回 401", async () => {
    mocks.canRead = false;
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "请先登录后阅读" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("已登录但无权访问时返回 403", async () => {
    mocks.user = { id: "reader", phone: "13900139000", role: "READER" };
    mocks.canRead = false;
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "当前账号无权访问该文章" });
  });

  it("有权限时返回签名配置和真实文档 URL", async () => {
    const response = await GET(
      request({ article: "article-1", url: "http://localhost:3001/?article=article-1" }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Vary")).toBe("Cookie");
    await expect(response.json()).resolves.toEqual({
      ...mocks.config,
      docUrl: "https://example.feishu.cn/docx/token-1",
    });
    expect(mocks.createConfig).toHaveBeenCalledWith(
      "http://localhost:3001/?article=article-1",
    );
  });

  it("飞书签名失败时返回 500，非生产环境附带细节", async () => {
    mocks.createConfig.mockRejectedValue(new Error("ticket unavailable"));
    const response = await GET(
      request({ article: "article-0", url: "http://localhost:3001/" }),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: "文档鉴权配置失败，请检查环境变量、应用权限和文档授权。",
      detail: "ticket unavailable",
    });
  });

  it("非法页面 URL 返回 500 而不是泄露内部异常", async () => {
    const response = await GET(
      request({ article: "article-0", url: "not-a-url" }),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: "文档鉴权配置失败，请检查环境变量、应用权限和文档授权。",
    });
  });
});
