"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, LockKeyhole, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatArticleTitle, formatDate } from "@/lib/content/articles";
import { DEFAULT_SITE_SETTINGS } from "@/lib/site";
import { cn } from "@/lib/utils";

export interface SidebarArticle {
  id: string;
  slug: string;
  title: string;
  isPublic: boolean;
  lastModifiedAt: number;
}

interface PeekState {
  article: SidebarArticle;
  order: number;
  displayTitle: string;
  top: number;
  left: number;
}

export function SidebarContent({
  articles,
  selectedId,
  user,
  siteName = DEFAULT_SITE_SETTINGS.siteName,
  siteSubtitle = DEFAULT_SITE_SETTINGS.siteSubtitle,
  showBrand = false,
  inSheet = false,
  onNavigate,
}: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
  showBrand?: boolean;
  inSheet?: boolean;
  onNavigate?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [moreAbove, setMoreAbove] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
  const [peek, setPeek] = useState<PeekState | null>(null);
  const activeItemRef = useRef<HTMLAnchorElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);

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

  const syncScrollHints = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    setMoreAbove(nav.scrollTop > 4);
    setMoreBelow(nav.scrollTop + nav.clientHeight < nav.scrollHeight - 4);
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    syncScrollHints();
    nav.addEventListener("scroll", syncScrollHints, { passive: true });
    window.addEventListener("resize", syncScrollHints, { passive: true });

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncScrollHints) : null;
    observer?.observe(nav);
    if (nav.firstElementChild) observer?.observe(nav.firstElementChild);

    return () => {
      nav.removeEventListener("scroll", syncScrollHints);
      window.removeEventListener("resize", syncScrollHints);
      observer?.disconnect();
    };
  }, [syncScrollHints, filteredArticles.length]);

  useEffect(() => {
    if (normalizedQuery || inSheet) return;
    const nav = navRef.current;
    const activeEl = activeItemRef.current;
    if (!nav || !activeEl) return;
    const navRect = nav.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    if (itemRect.top < navRect.top) {
      nav.scrollTop -= navRect.top - itemRect.top + 8;
    } else if (itemRect.bottom > navRect.bottom) {
      nav.scrollTop += itemRect.bottom - navRect.bottom + 8;
    }
  }, [selectedId, normalizedQuery, inSheet]);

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

  const stepNav = (direction: -1 | 1) => {
    const nav = navRef.current;
    if (!nav) return;
    const distance = Math.max(180, Math.round(nav.clientHeight * 0.65));
    nav.scrollBy?.({ top: direction * distance, behavior: "smooth" });
  };

  const handleOpenPeek = (
    element: HTMLElement,
    item: { article: SidebarArticle; order: number; displayTitle: string },
  ) => {
    if (showBrand || !normalizedQuery) return;
    const rect = element.getBoundingClientRect();
    const maxTop = Math.max(76, window.innerHeight - 136);
    setPeek({
      ...item,
      top: Math.min(Math.max(76, rect.top - 8), maxTop),
      left: Math.min(rect.right + 12, window.innerWidth - 300),
    });
  };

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
            onChange={(event) => {
              setQuery(event.target.value);
              setPeek(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setQuery("");
                setPeek(null);
                searchInputRef.current?.blur();
              }
            }}
            placeholder="搜索课程"
            aria-label="搜索课程"
            className="h-9 w-full rounded-lg border border-transparent bg-[#f4f5f7] pl-8 pr-8 text-[13px] text-[#18181b] placeholder:text-[#9ca3af] transition-[border-color,background-color] duration-150 hover:border-[#e6e8ec] focus:border-[#d4d8e0] focus:bg-white focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPeek(null);
              }}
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

      <div className="relative flex min-h-0 flex-1 flex-col">
        {!inSheet ? (
          <button
            type="button"
            aria-label="向上滚动目录"
            onClick={() => stepNav(-1)}
            tabIndex={moreAbove ? 0 : -1}
            className={cn(
              "absolute left-1/2 top-0.5 z-10 grid size-7 -translate-x-1/2 place-items-center rounded-full border border-black/[0.05] bg-white/95 text-[#71717a] shadow-[0_3px_10px_rgba(15,23,42,0.09)] backdrop-blur-sm transition-[opacity,color,transform] duration-150 hover:text-[#18181b] active:scale-95",
              moreAbove ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronUp size={14} />
          </button>
        ) : null}

        <nav
          ref={navRef}
          data-more-above={!inSheet && moreAbove ? "true" : undefined}
          data-more-below={!inSheet && moreBelow ? "true" : undefined}
          onMouseLeave={() => setPeek(null)}
          className={cn(
            "lumno-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8 pt-1",
            showBrand ? "px-3" : "pr-1",
          )}
          aria-label="课程文章列表"
        >
          {filteredArticles.length > 0 ? (
            <div className="grid min-w-0 gap-1">
              {filteredArticles.map((item) => {
                const { article, order, displayTitle } = item;
                const active = selectedId === article.id;
                const locked = !article.isPublic && !user;
                const href = `/?article=${encodeURIComponent(article.slug)}${locked ? "&login=1" : ""}`;
                return (
                  <Link
                    key={article.id}
                    ref={active ? activeItemRef : undefined}
                    href={href}
                    onClick={() => {
                      setPeek(null);
                      onNavigate?.();
                    }}
                    onMouseEnter={(event) => handleOpenPeek(event.currentTarget, item)}
                    onFocus={(event) => handleOpenPeek(event.currentTarget, item)}
                    onBlur={() => setPeek(null)}
                    prefetch={false}
                    title={displayTitle}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex min-h-[34px] w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] leading-5 transition-[background-color,color] duration-150",
                      active
                        ? "bg-[#f2f3f5] font-medium text-[#18181b]"
                        : "font-normal text-[#68707a] hover:bg-[#f7f8fa] hover:text-[#18181b]",
                    )}
                  >
                    <span
                      className={cn(
                        "w-4 shrink-0 font-mono text-[11px] tabular-nums transition-colors duration-150",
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
                        className="shrink-0 text-[#b0b7c2] transition-colors duration-150 group-hover:text-[#71717a]"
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

        {!inSheet ? (
          <button
            type="button"
            aria-label="向下滚动目录"
            onClick={() => stepNav(1)}
            tabIndex={moreBelow ? 0 : -1}
            className={cn(
              "absolute bottom-2 left-1/2 z-10 grid size-7 -translate-x-1/2 place-items-center rounded-full border border-black/[0.05] bg-white/95 text-[#71717a] shadow-[0_3px_10px_rgba(15,23,42,0.09)] backdrop-blur-sm transition-[opacity,color,transform] duration-150 hover:text-[#18181b] active:scale-95",
              moreBelow ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronDown size={14} />
          </button>
        ) : null}
      </div>

      {peek && normalizedQuery ? (
        <div
          style={{ top: `${peek.top}px`, left: `${peek.left}px` }}
          className="animate-lumno-peek-in pointer-events-none fixed z-40 hidden w-[272px] rounded-xl border border-[#dfe3ea] bg-gradient-to-b from-white to-[#f7f9fc] p-3.5 shadow-[0_16px_36px_rgba(17,24,39,0.08),0_3px_10px_rgba(17,24,39,0.05)] xl:block"
          aria-hidden="true"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#71717a]">
            <Badge
              variant={peek.article.isPublic ? "secondary" : "warning"}
              className={
                peek.article.isPublic
                  ? "bg-[#f2f3f5] px-2 py-0 text-[10px] font-medium text-[#3f3f46]"
                  : "px-2 py-0 text-[10px] font-medium"
              }
            >
              {peek.article.isPublic ? "公开文章" : "会员文章"}
            </Badge>
            <span className="font-mono tabular-nums">
              #{String(peek.order).padStart(2, "0")}
            </span>
          </div>
          <p className="mb-0 mt-2 text-[13px] font-semibold leading-5 text-[#18181b]">
            {peek.displayTitle}
          </p>
          <p className="mb-0 mt-1.5 text-[11px] text-[#8b929e] tabular-nums">
            更新于 {formatDate(peek.article.lastModifiedAt)}
          </p>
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
