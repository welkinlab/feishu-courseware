import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { LoginModalLazy } from "@/components/auth/login-modal-lazy";
import { ArticleBanner } from "@/components/reader/article-banner";
import { ArticleDocReaderLazy } from "@/components/reader/article-doc-reader-lazy";
import { ArticleNav, type ArticleNavItem } from "@/components/reader/article-nav";
import { CourseMenu } from "@/components/reader/course-menu";
import { CourseSidebar } from "@/components/reader/course-sidebar";
import { LockedArticleCard } from "@/components/reader/locked-article-card";
import { ReaderScrollChrome } from "@/components/reader/reader-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { maskPhone } from "@/lib/auth/phone";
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

  return (
    <>
      <link rel="preconnect" href="https://sf1-scmcdn-cn.feishucdn.com" />
      <link rel="preload" as="script" href={FEISHU_SDK_URL} />

      <div
        data-reader-scroll
        className="h-dvh overflow-y-auto bg-white [scrollbar-color:#e2e5ea_transparent] [scrollbar-width:thin]"
      >
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-full w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <CourseMenu {...sidebarProps} />
              <Link
                href="/"
                className="flex min-w-0 items-baseline gap-2.5 transition-opacity hover:opacity-75"
              >
                <span className="truncate text-[16px] font-semibold tracking-tight text-[#18181b]">
                  {siteSettings.siteName}
                </span>
                {siteSettings.siteSubtitle ? (
                  <span className="hidden truncate text-xs text-[#9ca3af] sm:inline">
                    {siteSettings.siteSubtitle}
                  </span>
                ) : null}
              </Link>
            </div>

            {selected ? (
              <div className="hidden min-w-0 items-center gap-2 text-[13px] text-[#71717a] lg:flex">
                <span className="max-w-[360px] truncate">{formatArticleTitle(selected.title)}</span>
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
                <>
                  {user.role === "ADMIN" ? (
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="hidden h-8 rounded-full px-3 text-xs font-medium text-[#525866] hover:bg-[#f4f5f7] hover:text-[#18181b] sm:inline-flex"
                    >
                      <Link href="/admin">管理后台</Link>
                    </Button>
                  ) : null}
                  <span className="inline-flex h-8 items-center rounded-full bg-[#f4f5f7] px-3 text-xs font-medium text-[#3f3f46] tabular-nums xl:hidden">
                    {maskPhone(user.phone)}
                  </span>
                </>
              )}
            </div>
          </div>
        </header>

        <ReaderScrollChrome articleKey={selected?.id ?? "empty"} />

        <main className="mx-auto w-full max-w-[1320px] px-4 pb-16 pt-2 sm:px-8 xl:grid xl:grid-cols-[252px_minmax(0,1fr)] xl:gap-12">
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
                  <ArticleNav previous={previous} next={next} />
                </div>
              ) : (
                <article className="mx-auto w-full max-w-[980px]">
                  <ArticleBanner variant={selectedIndex} className="mb-6" />

                  <header className="mb-4 flex flex-wrap items-center gap-2.5 text-xs text-[#8b929e]">
                    <Badge
                      variant={selectedIsPublic ? "secondary" : "warning"}
                      className={
                        selectedIsPublic
                          ? "bg-[#f3f4f6] font-medium text-[#3f3f46]"
                          : "font-medium"
                      }
                    >
                      {selectedIsPublic ? "公开文章" : "会员文章"}
                    </Badge>
                    <span className="tabular-nums">更新于 {formatDate(selected.publishedAt)}</span>
                    <span className="ml-auto font-mono text-[11px] text-[#9ca3af] tabular-nums">
                      {String(selectedIndex + 1).padStart(2, "0")} / {String(articles.length).padStart(2, "0")}
                    </span>
                    <h1 className="sr-only">{formatArticleTitle(selected.title)}</h1>
                    {selected.summary ? (
                      <p className="mb-0 mt-2 w-full max-w-2xl text-[13.5px] leading-6 text-[#71717a]">
                        {selected.summary}
                      </p>
                    ) : null}
                  </header>

                  <ArticleDocReaderLazy articleSlug={selected.slug} phone={user?.phone} />

                  <ArticleNav previous={previous} next={next} />

                  <footer className="flex items-center justify-center pt-10 text-xs text-[#9ca3af]">
                    <span>{siteSettings.siteName} · 感谢阅读</span>
                  </footer>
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
      </div>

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
