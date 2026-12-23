import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, CalendarDays, LogIn } from "lucide-react";
import { LoginModalLazy } from "@/components/auth/login-modal-lazy";
import { ArticleDocReaderLazy } from "@/components/reader/article-doc-reader-lazy";
import { ArticleNav, type ArticleNavItem } from "@/components/reader/article-nav";
import { CourseMenu } from "@/components/reader/course-menu";
import { CourseSidebar } from "@/components/reader/course-sidebar";
import { LockedArticleCard } from "@/components/reader/locked-article-card";
import { ReaderScrollChrome } from "@/components/reader/reader-chrome";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
  const progressPercent =
    selectedIndex >= 0 && articles.length > 0
      ? Math.round(((selectedIndex + 1) / articles.length) * 100)
      : 0;

  return (
    <>
      <link rel="preconnect" href="https://sf1-scmcdn-cn.feishucdn.com" />
      <link rel="preload" as="script" href={FEISHU_SDK_URL} />
      <header className="fixed inset-x-0 top-0 z-30 h-14 shrink-0 border-b border-[#eceef2] bg-white/92 px-4 backdrop-blur-md sm:px-10 xl:left-[280px]">
        <div className="mx-auto flex h-full w-full max-w-[1120px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <CourseMenu {...sidebarProps} />
            <Breadcrumb className="hidden sm:block">
              <BreadcrumbList className="flex-nowrap gap-1.5 text-xs">
                <BreadcrumbItem>
                  <BreadcrumbLink asChild className="text-[#6b7280] transition-colors hover:text-[#1d4ed8]">
                    <Link href="/">{siteSettings.siteName}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="text-[#d5d9de]">/</BreadcrumbSeparator>
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate font-medium text-[#202327]">
                    {selected ? formatArticleTitle(selected.title) : "课程文章"}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <span className="truncate text-sm font-semibold text-[#17191c] sm:hidden">
              {siteSettings.siteName}
            </span>
          </div>
          {!user ? (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-9 gap-1.5 rounded-lg border-[#dbe2ec] bg-white px-3.5 text-xs font-medium text-[#202327] shadow-none transition-colors hover:border-[#2563eb]/40 hover:bg-[#f4f8ff] hover:text-[#1d4ed8]"
            >
              <Link href={loginHref}><LogIn size={13} />登录</Link>
            </Button>
          ) : (
            <div className="flex items-center gap-2 xl:hidden">
              <span className="inline-flex h-8 items-center rounded-full border border-[#e6e9ef] bg-[#fafbfc] px-2.5 text-[11px] font-medium text-[#4b5157] tabular-nums">
                {maskPhone(user.phone)}
              </span>
            </div>
          )}
        </div>
      </header>

      <ReaderScrollChrome articleKey={selected?.id ?? "empty"} />

      <main className="h-dvh overflow-hidden bg-[#fafbfc] xl:grid xl:grid-cols-[280px_minmax(0,1fr)]">
        <CourseSidebar {...sidebarProps} />

        <div className="flex h-full min-h-0 min-w-0 flex-col bg-white">
          <div className="h-14 shrink-0" aria-hidden="true" />

          <section data-reader-scroll className="relative z-0 min-h-0 flex-1 overflow-y-auto bg-white [scrollbar-width:thin] [scrollbar-color:#d5d9de_transparent]">
            {selected ? (
              <div className="px-5 pb-16 pt-7 sm:px-10 sm:pt-10 lg:px-10">
                {requiresLogin ? (
                  <div className="mx-auto w-full max-w-[1120px]">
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
                  <article className="mx-auto w-full max-w-[1120px]">
                    <header className="mb-4 border-b border-[#f0f2f5] pb-4">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#6b7280]">
                        <Badge variant={selectedIsPublic ? "success" : "warning"}>
                          {selectedIsPublic ? "公开文章" : "会员文章"}
                        </Badge>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <CalendarDays size={12} className="text-[#8a9099]" />
                          {formatDate(selected.publishedAt)}
                        </span>
                        <div className="ml-auto flex items-center gap-2.5">
                          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#eef1f5] sm:inline-block" aria-hidden="true">
                            <span
                              className="block h-full rounded-full bg-[#2563eb]/75"
                              style={{ width: `${progressPercent}%` }}
                            />
                          </span>
                          <Badge
                            variant="outline"
                            className="border-[#e6e9ef] bg-[#fafbfc] font-mono text-[11px] font-medium text-[#525866] tabular-nums"
                          >
                            {String(selectedIndex + 1).padStart(2, "0")} / {String(articles.length).padStart(2, "0")}
                          </Badge>
                        </div>
                      </div>
                      <h1 className="sr-only">{formatArticleTitle(selected.title)}</h1>
                      {selected.summary ? (
                        <p className="mb-0 mt-3.5 max-w-2xl text-sm leading-7 text-[#5f6670]">
                          {selected.summary}
                        </p>
                      ) : null}
                    </header>

                    <ArticleDocReaderLazy articleSlug={selected.slug} phone={user?.phone} />

                    <ArticleNav previous={previous} next={next} />

                    <footer className="flex items-center justify-center py-8 text-xs text-[#8a9099]">
                      <span>{siteSettings.siteName} · 感谢阅读</span>
                    </footer>
                  </article>
                )}
              </div>
            ) : (
              <Empty className="min-h-[calc(100dvh-3.5rem)] justify-center gap-4 border-0 px-6">
                <EmptyMedia variant="icon"><BookOpen size={20} /></EmptyMedia>
                <EmptyHeader>
                  <EmptyTitle className="text-lg text-[#4b5157]">从目录选择一篇课程</EmptyTitle>
                </EmptyHeader>
              </Empty>
            )}
          </section>
        </div>

        {loginOpen ? (
          <LoginModalLazy
            open
            next={nextTarget}
            returnTo={returnTo}
            siteName={siteSettings.siteName}
          />
        ) : null}
      </main>
    </>
  );
}
