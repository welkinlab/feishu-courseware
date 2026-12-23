"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, LockKeyhole, Search, ShieldCheck, X } from "lucide-react";
import { ArticleVisibilityForm } from "@/components/admin/article-visibility-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { formatDate } from "@/lib/content/articles";
import { cn } from "@/lib/utils";

export interface AdminArticleItem {
  id: string;
  slug: string;
  displayTitle: string;
  summary: string;
  publishedAt: number;
  isPublic: boolean;
  order: number;
}

type VisibilityFilter = "all" | "public" | "member";

export function ArticleVisibilityList({
  articles,
}: {
  articles: AdminArticleItem[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<VisibilityFilter>("all");

  const publicCount = useMemo(
    () => articles.filter((article) => article.isPublic).length,
    [articles],
  );
  const memberCount = articles.length - publicCount;
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return articles.filter((article) => {
      if (filter === "public" && !article.isPublic) return false;
      if (filter === "member" && article.isPublic) return false;
      if (!normalizedQuery) return true;
      const orderText = String(article.order).padStart(2, "0");
      return (
        article.displayTitle.toLowerCase().includes(normalizedQuery) ||
        article.summary.toLowerCase().includes(normalizedQuery) ||
        orderText.includes(normalizedQuery)
      );
    });
  }, [articles, filter, normalizedQuery]);

  if (articles.length === 0) {
    return (
      <Empty className="min-h-40 gap-2 border-0 py-10">
        <EmptyHeader>
          <EmptyTitle className="text-xs font-normal text-[#71717a]">暂无已发布文章</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  const tabs: Array<{ key: VisibilityFilter; label: string; count: number }> = [
    { key: "all", label: "全部", count: articles.length },
    { key: "public", label: "公开", count: publicCount },
    { key: "member", label: "会员", count: memberCount },
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-[#f0f1f4] bg-[#fafbfc]/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div
          role="tablist"
          aria-label="按公开状态筛选文章"
          className="inline-flex w-fit items-center gap-1 rounded-full bg-[#f0f1f4]/90 p-1"
        >
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                  active
                    ? "bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                    : "text-[#68707a] hover:text-[#18181b]",
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder="搜索文章或编号"
            aria-label="搜索文章"
            className="h-8 w-full rounded-full border border-[#e6e8ec] bg-white pl-8 pr-8 text-xs text-[#18181b] placeholder:text-[#9ca3af] transition-[border-color,box-shadow] focus:border-[#18181b] focus:outline-none focus:ring-2 focus:ring-[#18181b]/8 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              aria-label="清空文章搜索"
              onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-[#8b929e] transition-colors hover:bg-[#f2f3f5] hover:text-[#18181b]"
            >
              <X size={12} />
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
          <span className="text-xs text-[#71717a]">没有符合条件的文章</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="h-7 rounded-full px-3 text-xs text-[#18181b] hover:bg-[#f2f3f5]"
          >
            重置筛选
          </Button>
        </div>
      ) : (
        <div className="divide-y divide-[#f0f1f4]">
          {filtered.map((article) => (
            <div
              key={article.id}
              className="flex flex-col gap-3 px-5 py-3 transition-colors hover:bg-[#fafbfc] sm:flex-row sm:items-center sm:px-6"
            >
              <Link
                href={`/?article=${encodeURIComponent(article.slug)}`}
                prefetch={false}
                className="group flex min-w-0 flex-1 items-center gap-3.5"
              >
                <span className="w-5 shrink-0 font-mono text-xs text-[#9ca3af] tabular-nums transition-colors group-hover:text-[#525866]">
                  {String(article.order).padStart(2, "0")}
                </span>
                <span className="grid min-w-0 gap-0.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <strong className="truncate text-[13.5px] font-medium text-[#18181b] transition-colors group-hover:text-[#1690f0]">
                      {article.displayTitle}
                    </strong>
                    <ArrowUpRight
                      size={12}
                      aria-hidden="true"
                      className="shrink-0 text-[#9ca3af] opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </span>
                  <small className="flex items-center gap-2 text-xs text-[#8b929e] tabular-nums">
                    <span>{formatDate(article.publishedAt)}</span>
                    {article.summary ? (
                      <>
                        <span className="text-[#d4d8e0]" aria-hidden="true">·</span>
                        <span className="max-w-[440px] truncate">{article.summary}</span>
                      </>
                    ) : null}
                  </small>
                </span>
              </Link>
              <div className="flex shrink-0 items-center justify-end gap-2.5">
                <Badge
                  variant={article.isPublic ? "secondary" : "warning"}
                  className={
                    article.isPublic
                      ? "border-0 bg-[#eef6ff] px-2.5 py-0.5 text-[11px] font-medium text-[#1690f0]"
                      : "border-0 bg-[#fef6e8] px-2.5 py-0.5 text-[11px] font-medium text-[#b45309]"
                  }
                >
                  {article.isPublic ? (
                    <>
                      <ShieldCheck size={11} className="mr-1" aria-hidden="true" />
                      公开
                    </>
                  ) : (
                    <>
                      <LockKeyhole size={10} className="mr-1" aria-hidden="true" />
                      会员
                    </>
                  )}
                </Badge>
                <ArticleVisibilityForm
                  articleId={article.id}
                  title={article.displayTitle}
                  isPublic={article.isPublic}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
