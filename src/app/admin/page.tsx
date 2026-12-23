import Link from "next/link";
import { ArrowUpRight, FileText, LockKeyhole, ShieldCheck, TriangleAlert, UsersRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { requireAdmin } from "@/lib/auth/session";
import { countActiveReaders } from "@/lib/db/users";
import { buildArticleVisibility, formatDate, formatArticleTitle } from "@/lib/content/articles";
import { loadArticleVisibility } from "@/lib/content/article-visibility";
import { getArticleFeedInfo, listPublishedArticles } from "@/lib/content/feishu-articles";
import { loadSiteSettings } from "@/lib/content/site-settings";
import { ArticleVisibilityForm } from "@/components/admin/article-visibility-form";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";

/** 后台概览与文章公开设置入口。 */
export default async function AdminPage() {
  await requireAdmin();

  const [readers, articles, visibility, siteSettings] = await Promise.all([
    countActiveReaders(),
    listPublishedArticles(),
    loadArticleVisibility(),
    loadSiteSettings(),
  ]);
  const feed = getArticleFeedInfo();
  const publicById = buildArticleVisibility(articles, visibility);
  const publicCount = [...publicById.values()].filter(Boolean).length;
  const permissionIssue = feed.source === "config" && Boolean(feed.warning?.includes("wiki:wiki"));
  const appId = process.env.FEISHU_APP_ID?.trim();
  const scopeUrl = appId
    ? `https://open.feishu.cn/app/${encodeURIComponent(appId)}/auth?q=wiki:wiki:readonly&op_from=openapi&token_type=tenant`
    : "https://open.feishu.cn/app";

  const stats = [
    { label: "课程文章", value: articles.length, suffix: "篇", note: feed.source === "wiki" ? "知识库同步的课程总数" : "本地兜底文章数", icon: FileText, primary: true },
    { label: "可访问用户", value: readers, suffix: "人", note: "已启用白名单读者", icon: UsersRound, primary: false },
    { label: "公开阅读", value: publicCount, suffix: "篇", note: "默认前 3 篇，可逐篇调整", icon: ShieldCheck, primary: false },
  ];

  return (
    <div className="min-h-screen px-4 py-8 sm:px-7 lg:px-10 lg:py-10">
      <div className="mx-auto w-full max-w-[1120px]">
        <header className="mb-8 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold tracking-[0.18em] text-[#6b7280]">WORKSPACE OVERVIEW</span>
            <h1 className="mb-2 mt-2 text-2xl font-semibold tracking-tight text-[#17191c]">后台概览</h1>
          </div>
          <Button asChild className="w-full rounded-xl bg-[#2563eb] shadow-[0_8px_20px_rgba(37,99,235,0.15)] hover:bg-[#1d4ed8] sm:w-auto">
            <Link href="/admin/whitelist"><UsersRound size={16} />白名单管理</Link>
          </Button>
        </header>

        {feed.source === "config" ? (
          <Alert variant="warning" className="mb-6">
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

        <section className="mb-7 grid gap-4 sm:grid-cols-3" aria-label="数据统计">
          {stats.map((stat) => {
            const StatIcon = stat.icon;
            return (
              <Card key={stat.label} className="rounded-xl border-[#e3e6ea] bg-white shadow-none">
                <CardContent className="relative p-5">
                  <div className="relative flex items-start justify-between">
                    <div>
                      <p className="m-0 text-xs text-[#5f6670]">{stat.label}</p>
                      <div className="mt-3 flex items-baseline gap-1.5">
                        <strong className="text-2xl font-semibold leading-none tracking-tight text-[#202327]">{stat.value}</strong>
                        <span className="text-xs text-[#5f6670]">{stat.suffix}</span>
                      </div>
                    </div>
                    <StatIcon size={17} className="text-[#5f6670]" />
                  </div>
                  <p className="relative mb-0 mt-4 border-t border-[#eceef2] pt-3 text-xs text-[#5f6670]">{stat.note}</p>
                </CardContent>
              </Card>
            );
          })}
        </section>

        <Card className="mb-7 rounded-2xl border-[#e3e6ea] bg-white shadow-none">
          <CardHeader className="border-b border-[#eceef2] px-5 py-5">
            <CardTitle className="text-sm font-semibold text-[#34383d]">站点设置</CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <SiteSettingsForm initialSettings={siteSettings} />
          </CardContent>
        </Card>

        <Card className="overflow-hidden rounded-2xl border-[#e3e6ea] bg-white shadow-none">
          <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#eceef2] px-5 py-5">
            <div className="grid gap-1.5">
              <CardTitle className="text-sm font-semibold text-[#34383d]">文章公开设置</CardTitle>
              <CardDescription className="text-xs text-[#5f6670]">默认前 3 篇公开；逐篇修改后立即生效。</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0 text-xs text-[#1d4ed8] hover:bg-[#e8efff]">
              <Link href="/">查看网站<ArrowUpRight size={13} /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {articles.length === 0 ? (
              <Empty className="min-h-40 gap-2 border-0 py-10">
                <EmptyHeader>
                  <EmptyTitle className="text-xs font-normal text-[#5f6670]">暂无已发布文章</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="divide-y divide-[#eceef2]">
                {articles.map((article, index) => {
                  const isPublic = publicById.get(article.id) ?? false;
                  return (
                    <div key={article.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                      <Link
                        href={`/?article=${encodeURIComponent(article.slug)}`}
                        prefetch={false}
                        className="group flex min-w-0 flex-1 items-start gap-3"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f1f3f6] font-mono text-xs font-semibold text-[#5f6670] transition-colors group-hover:bg-[#e8efff] group-hover:text-[#1d4ed8]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="grid min-w-0 gap-1">
                          <strong className="truncate text-xs font-semibold text-[#4b5157] transition-colors group-hover:text-[#1d4ed8]">
                            {formatArticleTitle(article.title)}
                          </strong>
                          <small className="flex items-center gap-2 text-xs text-[#5f6670]">
                            <span>{formatDate(article.publishedAt)}</span>
                            {article.summary ? (
                              <>
                                <span className="size-0.5 rounded-full bg-[#b7bdc5]" />
                                <span className="max-w-[440px] truncate">{article.summary}</span>
                              </>
                            ) : null}
                          </small>
                        </span>
                      </Link>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <Badge variant={isPublic ? "success" : "warning"}>
                          {isPublic ? <><ShieldCheck size={10} className="mr-1" />公开</> : <><LockKeyhole size={9} className="mr-1" />会员</>}
                        </Badge>
                        <ArticleVisibilityForm articleId={article.id} title={formatArticleTitle(article.title)} isPublic={isPublic} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
