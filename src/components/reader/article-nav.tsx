import Link from "next/link";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { formatArticleTitle } from "@/lib/content/articles";

export interface ArticleNavItem {
  title: string;
  href: string;
  locked: boolean;
}

export function ArticleNav({
  previous,
  next,
}: {
  previous?: ArticleNavItem;
  next?: ArticleNavItem;
}) {
  if (!previous && !next) return null;

  return (
    <nav className="mt-14 grid gap-3 border-t border-[#f0f1f4] pt-7 sm:grid-cols-2" aria-label="前后篇导航">
      {previous ? (
        <Link
          href={previous.href}
          className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#eceef2] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#d4d8e0] hover:bg-[#fafbfc]"
        >
          <ArrowLeft size={15} className="shrink-0 text-[#9ca3af] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#18181b]" />
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-[11px] font-medium text-[#9ca3af]">上一篇</span>
            <span className="flex min-w-0 items-center gap-1.5">
              <strong className="truncate text-[13.5px] font-medium text-[#18181b]">
                {formatArticleTitle(previous.title)}
              </strong>
              {previous.locked ? (
                <LockKeyhole size={12} className="shrink-0 text-[#b0b7c2]" />
              ) : null}
            </span>
          </span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next ? (
        <Link
          href={next.href}
          className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#eceef2] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#d4d8e0] hover:bg-[#fafbfc] sm:col-start-2 sm:justify-end sm:text-right"
        >
          <span className="grid min-w-0 flex-1 gap-0.5 sm:flex-initial">
            <span className="text-[11px] font-medium text-[#9ca3af]">下一篇</span>
            <span className="flex min-w-0 items-center gap-1.5 sm:justify-end">
              {next.locked ? (
                <LockKeyhole size={12} className="shrink-0 text-[#b0b7c2]" />
              ) : null}
              <strong className="truncate text-[13.5px] font-medium text-[#18181b]">
                {formatArticleTitle(next.title)}
              </strong>
            </span>
          </span>
          <ArrowRight size={15} className="shrink-0 text-[#9ca3af] transition-transform group-hover:translate-x-0.5 group-hover:text-[#18181b]" />
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
    </nav>
  );
}
