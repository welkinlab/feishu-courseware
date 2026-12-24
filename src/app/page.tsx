import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { LoginModalLazy } from "@/components/auth/login-modal-lazy";
import { UserMenu } from "@/components/auth/user-menu";
import { ArticleBanner } from "@/components/reader/article-banner";
import { ArticleDocReaderLazy } from "@/components/reader/article-doc-reader-lazy";
import { ArticleNav, type ArticleNavItem } from "@/components/reader/article-nav";
import type { FeishuConfig } from "@/components/reader/feishu-doc";
import { CourseSidebar } from "@/components/reader/course-sidebar";
import { LockedArticleCard } from "@/components/reader/locked-article-card";
import { MobileDock } from "@/components/reader/mobile-dock";
import { ReaderScrollChrome } from "@/components/reader/reader-chrome";
import { ReaderFooter } from "@/components/reader/reader-footer";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { safeInternalPath } from "@/lib/auth/redirect";
import { getSessionUser } from "@/lib/auth/session";
import { loadArticleVisibility } from "@/lib/content/article-visibility";
import {
  buildArticleVisibility,
  canReadArticle,
  formatArticleTitle,
  formatDate,
  type CourseArticle,
} from "@/lib/content/articles";
import { listPublishedArticles } from "@/lib/content/feishu-articles";
import { loadSiteSettings } from "@/lib/content/site-settings";
import { FEISHU_SDK_URL } from "@/lib/feishu/sdk";
import { createFeishuConfig } from "@/lib/feishu/server";
import { sanitizeFeishuDocHost } from "@/lib/site";

export default async function ReaderPage({
  searchParams,
}: {
  searchParams: Promise<{ article?: string; login?: string; next?: string }>;
}) {
  const [params, user, articles, visibility, siteSettings] = await Promise.all([
    searchParams,
    getSessionUser(),
    listPublishedArticles(),
    loadArticleVisibility(),
    loadSiteSettings(),
  ]);
  const requestedSlug = params.article;
  const loginOpen = params.login === "1";
  const requestedNext = params.next
    ? safeInternalPath(params.next, "") || undefined
    : undefined;

  const selected = requestedSlug
    ? articles.find((article) => article.slug === requestedSlug)
    : articles[0];
  if (requestedSlug && !selected) redirect("/");

  const publicById = buildArticleVisibility(articles, visibility);
  const selectedIndex = selected ? articles.findIndex((article) => article.id === selected.id) : -1;
  const selectedIsPublic = selected ? (publicById.get(selected.id) ?? false) : false;
  const requiresLogin = selected ? !canReadArticle(selected, user, articles, visibility) : false;
  const nextTarget = requestedNext ?? (selected ? `/?article=${encodeURIComponent(selected.slug)}` : "");
  const returnTo = selected ? `/?article=${encodeURIComponent(selected.slug)}` : "/";

  if (user && loginOpen) redirect(nextTarget || (user.role === "ADMIN" ? "/admin" : "/"));

  const toNavItem = (article: CourseArticle | undefined): ArticleNavItem | undefined => {
    if (!article) return undefined;
    const locked = !(publicById.get(article.id) ?? false) && !user;
    const base = `/?article=${encodeURIComponent(article.slug)}`;
    return {
      title: article.title,
      href: locked ? `${base}&login=1` : base,
      locked,
    };
  };

  const previous = toNavItem(selectedIndex > 0 ? articles[selectedIndex - 1] : undefined);
  const next = toNavItem(selectedIndex >= 0 ? articles[selectedIndex + 1] : undefined);
  const featuredArticles = articles
    .filter((article) => publicById.get(article.id) ?? false)
    .slice(0, 4)
    .map((article) => ({
      id: article.id,
      title: article.title,
      href: `/?article=${encodeURIComponent(article.slug)}`,
    }));
  const sidebarProps = {
    articles: articles.map((article) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      isPublic: publicById.get(article.id) ?? false,
      lastModifiedAt: article.publishedAt,
    })),
    selectedId: selected?.id,
    user: user ? { phone: user.phone, role: user.role } : null,
    siteName: siteSettings.siteName,
    siteSubtitle: siteSettings.siteSubtitle,
  };
  const loginHref = selected ? `/?article=${encodeURIComponent(selected.slug)}&login=1` : "/?login=1";

  const feishuDocHost = sanitizeFeishuDocHost(process.env.FEISHU_DOC_HOST);
  let initialFeishuConfig: FeishuConfig | undefined;
  if (selected && !requiresLogin) {
    const configuredOrigin = process.env.SITE_ORIGIN?.trim();
    if (configuredOrigin) {
      try {
        const originUrl = new URL(configuredOrigin);
        if (originUrl.protocol === "http:" || originUrl.protocol === "https:") {
          const config = await createFeishuConfig(`${originUrl.origin}/`);
          initialFeishuConfig = { ...config, docUrl: selected.docUrl };
        }
      } catch {
        // 飞书签名不可用时回退客户端 /api/feishu/config，避免整页渲染失败
        initialFeishuConfig = undefined;
      }
    }
  }

  return (
    <>
      <link rel="preconnect" href="https://sf1-scmcdn-cn.feishucdn.com" />
      {feishuDocHost ? <link rel="preconnect" href={`https://${feishuDocHost}`} /> : null}
      <link rel="preload" as="script" href={FEISHU_SDK_URL} />

      <div
        data-reader-scroll
        className="min-h-dvh w-full overflow-x-clip bg-white"
      >
        <div className="h-16">
          <header
            data-reader-header
            data-nav-state="hero"
            className="group reader-top-nav"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/"
                className="flex min-w-0 items-baseline gap-2.5 transition-opacity hover:opacity-75"
              >
                <span className="truncate text-[16px] font-semibold tracking-tight text-[#18181b]">
                  {siteSettings.siteName}
                </span>
                {siteSettings.siteSubtitle ? (
                  <span className="hidden truncate text-xs text-[#9ca3af] group-data-[scrolled=true]:hidden sm:inline">
                    {siteSettings.siteSubtitle}
                  </span>
                ) : null}
              </Link>
            </div>

            {selected ? (
              <div className="reader-top-title pointer-events-none hidden min-w-0 items-center gap-2 text-[13px] text-[#71717a] md:flex">
                <span className="max-w-[300px] truncate">{formatArticleTitle(selected.title)}</span>
              </div>
            ) : null}

            <div className="flex shrink-0 items-center gap-2.5">
              {!user ? (
                <Button
                  asChild
                  size="sm"
                  className="h-9 rounded-full bg-[#18181b] px-4 text-[13px] font-medium text-white shadow-none transition-colors hover:bg-[#27272a]"
                >
                  <Link href={loginHref}>登录</Link>
                </Button>
              ) : (
                <UserMenu user={{ phone: user.phone, role: user.role }} />
              )}
            </div>
          </header>
        </div>

        <ReaderScrollChrome articleKey={selected?.id ?? "empty"} />

        <main className="mx-auto w-full max-w-[1320px] px-4 pb-6 pt-2 sm:px-8 xl:grid xl:grid-cols-[252px_minmax(0,1fr)] xl:gap-12 xl:pb-8">
          <CourseSidebar {...sidebarProps} />

          <div className="min-w-0 pt-2 xl:pt-4">
            {selected ? (
              requiresLogin ? (
                <div className="mx-auto w-full max-w-[960px]">
                  <LockedArticleCard
                    title={selected.title}
                    summary={selected.summary}
                    publishedAt={selected.publishedAt}
                    index={selectedIndex}
                    total={articles.length}
                    loginHref={loginHref}
                  />
                  <ArticleNav
                    previous={previous}
                    next={next}
                    currentIndex={selectedIndex}
                    total={articles.length}
                    isPublic={selectedIsPublic}
                    userRole={user?.role ?? null}
                  />
                </div>
              ) : (
                <article className="mx-auto w-full max-w-[980px]">
                  <ArticleBanner variant={selectedIndex} className="mb-5" />

                  <header className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-[#8b929e]">
                    <span>{selectedIsPublic ? "公开文章" : "会员文章"}</span>
                    <span aria-hidden="true" className="text-[#d4d8e0]">·</span>
                    <span className="tabular-nums">更新于 {formatDate(selected.publishedAt)}</span>
                    <h1 className="sr-only">{formatArticleTitle(selected.title)}</h1>
                    {selected.summary ? (
                      <p className="mb-0 mt-1.5 w-full max-w-2xl text-[13.5px] leading-6 text-[#71717a]">
                        {selected.summary}
                      </p>
                    ) : null}
                  </header>

                  <ArticleDocReaderLazy
                    articleSlug={selected.slug}
                    phone={user?.phone}
                    initialConfig={initialFeishuConfig}
                  />

                  <ArticleNav
                    previous={previous}
                    next={next}
                    currentIndex={selectedIndex}
                    total={articles.length}
                    isPublic={selectedIsPublic}
                    loginHref={!user ? loginHref : undefined}
                    userRole={user?.role ?? null}
                  />
                </article>
              )
            ) : (
              <Empty className="min-h-[calc(100dvh-10rem)] justify-center gap-4 border-0 px-6">
                <EmptyMedia variant="icon"><BookOpen size={20} /></EmptyMedia>
                <EmptyHeader>
                  <EmptyTitle className="text-lg text-[#3f3f46]">从目录选择一篇课程</EmptyTitle>
                </EmptyHeader>
              </Empty>
            )}
          </div>
        </main>

        <ReaderFooter
          siteName={siteSettings.siteName}
          siteSubtitle={siteSettings.siteSubtitle}
          featuredArticles={featuredArticles}
          user={user ? { phone: user.phone, role: user.role } : null}
          loginHref={loginHref}
        />
      </div>

      <MobileDock {...sidebarProps} articleSlug={selected?.slug} />

      {loginOpen ? (
        <LoginModalLazy
          open
          next={nextTarget}
          returnTo={returnTo}
          siteName={siteSettings.siteName}
        />
      ) : null}
    </>
  );
}
