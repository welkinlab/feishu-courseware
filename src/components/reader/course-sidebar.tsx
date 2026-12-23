"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LockKeyhole, Search, X } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { maskPhone } from "@/lib/auth/phone";
import { DEFAULT_SITE_SETTINGS, getSiteBadgeChar } from "@/lib/site";
import { cn } from "@/lib/utils";
import { formatArticleTitle, formatDate } from "@/lib/content/articles";

export interface SidebarArticle {
  id: string;
  slug: string;
  title: string;
  isPublic: boolean;
  lastModifiedAt: number;
}

export function SidebarContent({
  articles,
  selectedId,
  user,
  siteName = DEFAULT_SITE_SETTINGS.siteName,
  siteSubtitle = DEFAULT_SITE_SETTINGS.siteSubtitle,
  onNavigate,
}: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
  onNavigate?: () => void;
}) {
  const [query, setQuery] = useState("");
  const activeItemRef = useRef<HTMLAnchorElement>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredArticles = useMemo(() => {
    const indexed = articles.map((article, index) => ({
      article,
      order: index + 1,
      displayTitle: formatArticleTitle(article.title),
    }));
    if (!normalizedQuery) return indexed;
    return indexed.filter(({ article, order, displayTitle }) => {
      const orderText = String(order).padStart(2, "0");
      return (
        displayTitle.toLowerCase().includes(normalizedQuery) ||
        article.title.toLowerCase().includes(normalizedQuery) ||
        orderText.includes(normalizedQuery)
      );
    });
  }, [articles, normalizedQuery]);

  useEffect(() => {
    if (normalizedQuery) return;
    activeItemRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [selectedId, normalizedQuery]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#fafbfc]">
      <div className="px-5 pb-3 pt-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="group flex items-center gap-3 rounded-xl transition-opacity hover:opacity-90"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] text-[15px] font-semibold text-white shadow-[0_6px_14px_rgba(37,99,235,0.22)]">
            {getSiteBadgeChar(siteName)}
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[15px] font-semibold tracking-tight text-[#17191c]">
              {siteName}
            </strong>
            {siteSubtitle ? (
              <span className="mt-0.5 block truncate text-[11px] tracking-[0.14em] text-[#6b7280]">
                {siteSubtitle}
              </span>
            ) : null}
          </span>
        </Link>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-[0.1em] text-[#6b7280]">
            课程目录
          </span>
          <Badge
            variant="secondary"
            className="bg-[#eef1f5] px-2 py-0 text-[11px] font-medium text-[#525866] tabular-nums"
          >
            {normalizedQuery
              ? `${filteredArticles.length} / ${articles.length}`
              : articles.length}
          </Badge>
        </div>

        <div className="relative mt-2.5">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a9099]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索课程…"
            aria-label="搜索课程"
            className="h-9 w-full rounded-lg border border-[#e3e6ec] bg-white pl-8 pr-8 text-xs text-[#202327] placeholder:text-[#98a0ab] transition-colors focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/15 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[#8a9099] transition-colors hover:bg-[#eef1f5] hover:text-[#202327]"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      <nav
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-1 [scrollbar-color:#d5d9de_transparent] [scrollbar-width:thin]"
        aria-label="课程文章列表"
      >
        {filteredArticles.length > 0 ? (
          <div className="grid gap-1">
            {filteredArticles.map(({ article, order, displayTitle }) => {
              const active = selectedId === article.id;
              const locked = !article.isPublic && !user;
              const href = `/?article=${encodeURIComponent(article.slug)}${locked ? "&login=1" : ""}`;
              return (
                <Button
                  key={article.id}
                  asChild
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "relative h-auto min-h-11 w-full justify-start gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-normal transition-all",
                    active
                      ? "bg-white font-medium text-[#1d4ed8] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-[#2563eb]/15 hover:bg-white hover:text-[#1d4ed8]"
                      : "text-[#4b5157] hover:bg-[#eef1f5]/80 hover:text-[#17191c]",
                  )}
                >
                  <Link
                    ref={active ? activeItemRef : undefined}
                    href={href}
                    onClick={onNavigate}
                    prefetch={false}
                    title={displayTitle}
                    aria-current={active ? "page" : undefined}
                  >
                    {active ? (
                      <span
                        className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[#2563eb]"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span
                      className={cn(
                        "w-5 shrink-0 font-mono text-[11px] tabular-nums",
                        active ? "font-semibold text-[#2563eb]" : "text-[#8a9099]",
                      )}
                    >
                      {String(order).padStart(2, "0")}
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="max-w-full truncate leading-5">{displayTitle}</span>
                      <span className="max-w-[180px] truncate text-[11px] leading-4 text-[#8a9099] tabular-nums">
                        最后修改 {formatDate(article.lastModifiedAt)}
                      </span>
                    </span>
                    {locked ? (
                      <LockKeyhole size={12} className="shrink-0 text-[#a0a6af]" />
                    ) : active ? (
                      <span className="size-1.5 shrink-0 rounded-full bg-[#2563eb]" />
                    ) : null}
                  </Link>
                </Button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#e3e6ec] bg-white/60 px-4 py-8 text-center">
            <span className="text-xs text-[#6b7280]">未找到相关课程</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setQuery("")}
              className="h-7 px-2.5 text-xs text-[#2563eb] hover:bg-[#e8efff] hover:text-[#1d4ed8]"
            >
              清空搜索
            </Button>
          </div>
        )}
      </nav>

      {user ? (
        <>
          <Separator className="bg-[#e8ebf0]" />
          <div className="p-3.5">
            <div className="flex items-center gap-2 rounded-xl border border-[#e6e9ef] bg-white px-2.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="bg-[#e8efff] text-xs font-semibold text-[#1d4ed8]">
                  {user.phone.slice(-2)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-xs font-medium text-[#202327] tabular-nums">
                  {maskPhone(user.phone)}
                </p>
                <p className="m-0 text-[11px] text-[#6b7280]">
                  {user.role === "ADMIN" ? "管理员" : "已登录"}
                </p>
              </div>
              {user.role === "ADMIN" ? (
                <Button asChild variant="link" size="sm" className="h-7 px-1.5 text-xs">
                  <Link href="/admin" onClick={onNavigate}>后台</Link>
                </Button>
              ) : null}
              <LogoutButton />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function CourseSidebar(props: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
}) {
  return (
    <aside className="hidden h-dvh min-h-0 border-r border-[#e6e9ef] bg-[#fafbfc] xl:block">
      <SidebarContent {...props} />
    </aside>
  );
}
