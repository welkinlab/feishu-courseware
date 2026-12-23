"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LockKeyhole, Search, X } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { maskPhone } from "@/lib/auth/phone";
import { formatArticleTitle } from "@/lib/content/articles";
import { DEFAULT_SITE_SETTINGS } from "@/lib/site";
import { cn } from "@/lib/utils";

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
  showBrand = false,
  onNavigate,
}: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
  showBrand?: boolean;
  onNavigate?: () => void;
}) {
  const [query, setQuery] = useState("");
  const activeItemRef = useRef<HTMLAnchorElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!searchInputRef.current || searchInputRef.current.offsetParent === null) return;
      event.preventDefault();
      searchInputRef.current.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className={cn("shrink-0", showBrand ? "px-5 pb-3 pt-5" : "pb-3 pt-1")}>
        {showBrand ? (
          <Link
            href="/"
            onClick={onNavigate}
            className="mb-5 flex flex-col gap-0.5 pr-8 transition-opacity hover:opacity-80"
          >
            <strong className="truncate text-[16px] font-semibold tracking-tight text-[#18181b]">
              {siteName}
            </strong>
            {siteSubtitle ? (
              <span className="truncate text-[11px] text-[#8b929e]">{siteSubtitle}</span>
            ) : null}
          </Link>
        ) : null}

        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setQuery("");
                searchInputRef.current?.blur();
              }
            }}
            placeholder="搜索课程"
            aria-label="搜索课程"
            className="h-9 w-full rounded-lg border border-transparent bg-[#f4f5f7] pl-8 pr-8 text-[13px] text-[#18181b] placeholder:text-[#9ca3af] transition-colors hover:border-[#e6e8ec] focus:border-[#d4d8e0] focus:bg-white focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[#8b929e] transition-colors hover:bg-[#e9ecf0] hover:text-[#18181b]"
            >
              <X size={13} />
            </button>
          ) : (
            <kbd
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#e3e5e9] bg-white px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#9ca3af] sm:inline-block"
              aria-hidden="true"
            >
              /
            </kbd>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between px-2">
          <span className="text-[12px] font-semibold tracking-tight text-[#18181b]">
            课程目录
          </span>
          <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
            {normalizedQuery
              ? `${filteredArticles.length} / ${articles.length}`
              : articles.length}
          </span>
        </div>
      </div>

      <nav
        className={cn(
          "sidebar-fade-mask min-h-0 flex-1 overflow-y-auto pb-8 [scrollbar-color:#e2e5ea_transparent] [scrollbar-width:thin]",
          showBrand ? "px-3" : "pr-1",
        )}
        aria-label="课程文章列表"
      >
        {filteredArticles.length > 0 ? (
          <div className="grid min-w-0 gap-0.5">
            {filteredArticles.map(({ article, order, displayTitle }) => {
              const active = selectedId === article.id;
              const locked = !article.isPublic && !user;
              const href = `/?article=${encodeURIComponent(article.slug)}${locked ? "&login=1" : ""}`;
              return (
                <Link
                  key={article.id}
                  ref={active ? activeItemRef : undefined}
                  href={href}
                  onClick={onNavigate}
                  prefetch={false}
                  title={displayTitle}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] leading-5 transition-colors",
                    active
                      ? "bg-[#f2f3f5] font-medium text-[#18181b]"
                      : "font-normal text-[#68707a] hover:bg-[#f7f8fa] hover:text-[#18181b]",
                  )}
                >
                  <span
                    className={cn(
                      "w-4 shrink-0 font-mono text-[11px] tabular-nums transition-colors",
                      active
                        ? "text-[#525866]"
                        : "text-[#b0b7c2] group-hover:text-[#71717a]",
                    )}
                  >
                    {String(order).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{displayTitle}</span>
                  {locked ? (
                    <LockKeyhole
                      size={12}
                      className="shrink-0 text-[#b0b7c2] transition-colors group-hover:text-[#71717a]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#e6e8ec] px-4 py-8 text-center">
            <span className="text-xs text-[#71717a]">未找到相关课程</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setQuery("")}
              className="h-7 px-2.5 text-xs text-[#18181b] hover:bg-[#f2f3f5]"
            >
              清空搜索
            </Button>
          </div>
        )}
      </nav>

      {user ? (
        <div className={cn("shrink-0 border-t border-[#f0f1f4] pt-3", showBrand ? "px-4 pb-4" : "pb-4")}>
          <div className="flex items-center gap-2 rounded-xl px-1.5 py-1">
            <Avatar className="size-7 shrink-0">
              <AvatarFallback className="bg-[#f2f3f5] text-[11px] font-medium text-[#3f3f46]">
                {user.phone.slice(-2)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-xs font-medium text-[#18181b] tabular-nums">
                {maskPhone(user.phone)}
              </p>
              <p className="m-0 text-[11px] text-[#8b929e]">
                {user.role === "ADMIN" ? "管理员" : "已登录"}
              </p>
            </div>
            {user.role === "ADMIN" ? (
              <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs text-[#525866] hover:bg-[#f2f3f5] hover:text-[#18181b]">
                <Link href="/admin" onClick={onNavigate}>后台</Link>
              </Button>
            ) : null}
            <LogoutButton />
          </div>
        </div>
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
    <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] min-h-0 bg-white pt-4 xl:block">
      <SidebarContent {...props} />
    </aside>
  );
}
