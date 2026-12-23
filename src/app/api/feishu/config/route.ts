import { createFeishuConfig } from "@/lib/feishu/server";
import { consumeRateLimit } from "@/lib/auth/rate-limit";
import { getClientIp } from "@/lib/auth/request";
import { getSessionUser } from "@/lib/auth/session";
import { canReadArticle } from "@/lib/content/articles";
import { loadArticleVisibility } from "@/lib/content/article-visibility";
import { listPublishedArticles } from "@/lib/content/feishu-articles";
import { isTrustedSiteOrigin } from "@/lib/site-origin";

export const runtime = "nodejs";

/**
 * 飞书组件签名接口。
 *
 * 浏览器只传文章标识和当前页面 URL；服务端校验站点来源、路径、频率与文章权限后，
 * 才返回签名和真实文档 URL，避免客户端自选任意文档或刷爆飞书应用配额。
 */
const NO_STORE = {
  "Cache-Control": "no-store",
  Vary: "Cookie",
};

const CONFIG_RATE_LIMIT_WINDOW_MS = 60_000;
const CONFIG_RATE_LIMIT_MAX_PER_USER = 60;
const CONFIG_RATE_LIMIT_MAX_PER_IP = 60;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pageUrl = searchParams.get("url");
  const articleSlug = searchParams.get("article");

  if (!pageUrl || !articleSlug) {
    return Response.json(
      { error: "缺少页面 URL 或文章标识" },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const parsedPageUrl = new URL(pageUrl);
    if (!isTrustedSiteOrigin(parsedPageUrl.origin)) {
      return Response.json(
        { error: "页面 URL 来源不受信任" },
        { status: 400, headers: NO_STORE },
      );
    }

    if (parsedPageUrl.pathname !== "/") {
      return Response.json(
        { error: "页面 URL 路径无效" },
        { status: 400, headers: NO_STORE },
      );
    }

    const [user, ip] = await Promise.all([getSessionUser(), getClientIp()]);
    if (
      ip &&
      !(await consumeRateLimit(
        `feishu-config:ip:${ip}:1m`,
        CONFIG_RATE_LIMIT_MAX_PER_IP,
        CONFIG_RATE_LIMIT_WINDOW_MS,
      ))
    ) {
      return Response.json(
        { error: "请求过于频繁，请稍后再试" },
        { status: 429, headers: NO_STORE },
      );
    }
    if (
      user &&
      !(await consumeRateLimit(
        `feishu-config:user:${user.id}:1m`,
        CONFIG_RATE_LIMIT_MAX_PER_USER,
        CONFIG_RATE_LIMIT_WINDOW_MS,
      ))
    ) {
      return Response.json(
        { error: "请求过于频繁，请稍后再试" },
        { status: 429, headers: NO_STORE },
      );
    }

    const [articles, visibility] = await Promise.all([
      listPublishedArticles(),
      loadArticleVisibility(),
    ]);
    const article = articles.find((item) => item.slug === articleSlug || item.id === articleSlug);
    if (!article) {
      return Response.json({ error: "文章不存在" }, { status: 404, headers: NO_STORE });
    }

    if (!canReadArticle(article, user, articles, visibility)) {
      return Response.json(
        { error: user ? "当前账号无权访问该文章" : "请先登录后阅读" },
        { status: user ? 403 : 401, headers: NO_STORE },
      );
    }

    const config = await createFeishuConfig(parsedPageUrl.toString());
    return Response.json(
      { ...config, docUrl: article.docUrl },
      { headers: NO_STORE },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : "未知错误";
    console.error("[feishu-config]", detail);
    return Response.json(
      {
        error: "文档鉴权配置失败，请检查环境变量、应用权限和文档授权。",
        ...(process.env.NODE_ENV === "production" ? {} : { detail }),
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
