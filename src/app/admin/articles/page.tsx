import Link from "next/link";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import { ArticleVisibilityList } from "@/components/admin/article-visibility-list";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/session";
import { buildArticleVisibility, formatArticleTitle } from "@/lib/content/articles";
import { loadArticleVisibility } from "@/lib/content/article-visibility";
import { getArticleFeedInfo, listPublishedArticles } from "@/lib/content/feishu-articles";

/** 文章公开设置页：独立管理全部课程文章的公开/会员访问权限。 */
export default async function AdminArticlesPage() {
  await requireAdmin();

  const [articles, visibility] = await Promise.all([
    listPublishedArticles(),
    loadArticleVisibility(),
  ]);
  const feed = getArticleFeedInfo();
  const publicById = buildArticleVisibility(articles, visibility);
  const publicCount = [...publicById.values()].filter(Boolean).length;
  const permissionIssue = feed.source === "config" && Boolean(feed.warning?.includes("wiki:wiki"));
  const appId = process.env.FEISHU_APP_ID?.trim();
  const scopeUrl = appId
    ? `https://open.feishu.cn/app/${encodeURIComponent(appId)}/auth?q=wiki:wiki:readonly&op_from=openapi&token_type=tenant`
    : "https://open.feishu.cn/app";

  const articleItems = articles.map((article, index) => ({
    id: article.id,
    slug: article.slug,
    displayTitle: formatArticleTitle(article.title),
    summary: article.summary,
    publishedAt: article.publishedAt,
    isPublic: publicById.get(article.id) ?? false,
    order: index + 1,
  }));

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <header className="relative mb-5 flex flex-col items-start justify-between gap-3.5 overflow-hidden rounded-2xl border border-[#eceef2] bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_8%_0%,#eff5fc_0%,transparent_58%),radial-gradient(80%_120%_at_92%_10%,#f8f2ea_0%,transparent_56%)] opacity-85"
        />
        <div className="relative z-10 flex items-center gap-2.5">
          <h1 className="m-0 text-[20px] font-semibold tracking-tight text-[#18181b]">
            文章公开设置
          </h1>
          <span className="inline-flex items-center rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-[#68707a] ring-1 ring-[#eceef2] tabular-nums">
            公开 {publicCount} / {articles.length} 篇
          </span>
        </div>
        <Button
          asChild
          variant="outline"
          className="relative z-10 h-9 rounded-full border-[#e6e8ec] bg-white px-4 text-[13px] font-medium text-[#3f3f46] shadow-none transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
        >
          <Link href="/">
            <span>查看网站</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </Button>
      </header>

      {feed.source === "config" ? (
        <Alert variant="warning" className="mb-5 rounded-2xl border-[#f5dfc0] bg-[#fffbf5]">
          <TriangleAlert />
          <AlertTitle>当前使用本地兜底列表</AlertTitle>
          <AlertDescription className="text-xs leading-5">
            知识库未同步成功{feed.warning ? `：${feed.warning.slice(0, 180)}` : "。"}
            {permissionIssue ? (
              <>
                {" "}
                <a href={scopeUrl} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                  去开通知识库读取权限
                </a>
              </>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="overflow-hidden rounded-2xl border-[#eceef2] bg-white shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#f0f1f4] px-5 py-3.5 sm:px-6">
          <CardTitle className="text-[14px] font-semibold tracking-tight text-[#18181b]">
            课程文章
          </CardTitle>
          <CardDescription className="text-xs text-[#8b929e] tabular-nums">
            共 {articles.length} 篇
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ArticleVisibilityList articles={articleItems} />
        </CardContent>
      </Card>
    </div>
  );
}
