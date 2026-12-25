"use client";

import Link from "next/link";
import { ArrowUp, ArrowUpRight, LockKeyhole } from "lucide-react";
import { LoginTrigger } from "@/components/auth/login-modal-host";
import { formatArticleTitle } from "@/lib/content/articles";

export interface ArticleNavItem {
  title: string;
  href: string;
  locked: boolean;
}

export interface ArticleNavProps {
  previous?: ArticleNavItem;
  next?: ArticleNavItem;
  currentIndex?: number;
  total?: number;
  isPublic?: boolean;
  loginHref?: string;
  userRole?: "ADMIN" | "READER" | null;
}

export function ArticleNav({
  previous,
  next,
  currentIndex,
  total,
  isPublic,
  loginHref,
  userRole,
}: ArticleNavProps) {
  const hasProgress =
    typeof currentIndex === "number" &&
    currentIndex >= 0 &&
    typeof total === "number" &&
    total > 0;
  const showLoginAction = !userRole && Boolean(loginHref);
  const showAdminAction = userRole === "ADMIN";
  const hasClosingBar = hasProgress || isPublic !== undefined || showLoginAction || showAdminAction;
  const hasSiblingNav = Boolean(previous || next);

  if (!hasClosingBar && !hasSiblingNav) return null;

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section className="mt-16 space-y-3 border-t border-[#f0f1f4] pt-8" aria-label="文末导航">
      {hasClosingBar ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eceef2] bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#8b929e]">
            {hasProgress ? (
              <span className="font-mono font-medium text-[#525866] tabular-nums">
                {String(currentIndex + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
            ) : null}
            {hasProgress && isPublic !== undefined ? (
              <span aria-hidden="true" className="text-[#d4d8e0]">
                ·
              </span>
            ) : null}
            {isPublic !== undefined ? (
              <span className="text-[#71717a]">{isPublic ? "公开" : "会员"}</span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleScrollTop}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#525866] transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
            >
              <ArrowUp size={13} aria-hidden="true" />
              <span>回到顶部</span>
            </button>
            {showAdminAction ? (
              <Link
                href="/admin"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#525866] transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
              >
                <span>管理后台</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            ) : null}
            {showLoginAction && loginHref ? (
              <LoginTrigger
                href={loginHref}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#18181b] transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa]"
              >
                <LockKeyhole size={12} aria-hidden="true" className="text-[#71717a]" />
                <span>登录解锁全部</span>
              </LoginTrigger>
            ) : null}
          </div>
        </div>
      ) : null}

      {hasSiblingNav ? (
        <nav className="grid gap-3 sm:grid-cols-2" aria-label="前后篇导航">
          {previous ? (
            <Link
              href={previous.href}
              className="group flex min-w-0 flex-col gap-1 rounded-xl border border-[#eceef2] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#d4d8e0] hover:bg-[#fafbfc]"
            >
              <span className="text-[11px] font-medium text-[#9ca3af]">上一篇</span>
              <span className="flex min-w-0 items-center gap-1.5">
                <strong className="truncate text-[13.5px] font-medium text-[#18181b] transition-colors group-hover:text-[#0f172a]">
                  {formatArticleTitle(previous.title)}
                </strong>
                {previous.locked ? (
                  <LockKeyhole size={12} className="shrink-0 text-[#b0b7c2]" />
                ) : null}
              </span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next ? (
            <Link
              href={next.href}
              className="group flex min-w-0 flex-col gap-1 rounded-xl border border-[#eceef2] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#d4d8e0] hover:bg-[#fafbfc] sm:col-start-2 sm:items-end sm:text-right"
            >
              <span className="text-[11px] font-medium text-[#9ca3af]">下一篇</span>
              <span className="flex min-w-0 items-center gap-1.5 sm:justify-end">
                {next.locked ? (
                  <LockKeyhole size={12} className="shrink-0 text-[#b0b7c2]" />
                ) : null}
                <strong className="truncate text-[13.5px] font-medium text-[#18181b] transition-colors group-hover:text-[#0f172a]">
                  {formatArticleTitle(next.title)}
                </strong>
              </span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
        </nav>
      ) : null}
    </section>
  );
}
