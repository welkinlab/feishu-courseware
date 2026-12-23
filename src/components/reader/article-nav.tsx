import Link from "next/link";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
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
    <nav className="mt-12 grid gap-3 border-t border-[#eef0f4] pt-7 sm:grid-cols-2" aria-label="前后篇导航">
      {previous ? (
        <Button
          asChild
          variant="outline"
          className="group h-auto w-full min-w-0 justify-start gap-3 rounded-xl border-[#e6e9ef] bg-white px-4 py-3.5 text-left font-normal shadow-none transition-all hover:border-[#bfd3fb] hover:bg-[#f8fbff] hover:shadow-[0_4px_14px_rgba(37,99,235,0.06)]"
        >
          <Link href={previous.href}>
            <ArrowLeft size={16} className="shrink-0 text-[#8a9099] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#2563eb]" />
            <span className="grid min-w-0 flex-1 gap-1">
              <span className="text-[11px] font-medium text-[#8a9099]">上一篇</span>
              <span className="flex min-w-0 items-center gap-1.5">
                <strong className="truncate text-sm font-medium text-[#202327] group-hover:text-[#1d4ed8]">
                  {formatArticleTitle(previous.title)}
                </strong>
                {previous.locked ? (
                  <LockKeyhole size={12} className="shrink-0 text-[#a0a6af]" />
                ) : null}
              </span>
            </span>
          </Link>
        </Button>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next ? (
        <Button
          asChild
          variant="outline"
          className="group h-auto w-full min-w-0 justify-between gap-3 rounded-xl border-[#e6e9ef] bg-white px-4 py-3.5 text-left font-normal shadow-none transition-all hover:border-[#bfd3fb] hover:bg-[#f8fbff] hover:shadow-[0_4px_14px_rgba(37,99,235,0.06)] sm:col-start-2 sm:justify-end sm:text-right"
        >
          <Link href={next.href}>
            <span className="grid min-w-0 flex-1 gap-1 sm:flex-initial">
              <span className="text-[11px] font-medium text-[#8a9099]">下一篇</span>
              <span className="flex min-w-0 items-center gap-1.5 sm:justify-end">
                {next.locked ? (
                  <LockKeyhole size={12} className="shrink-0 text-[#a0a6af]" />
                ) : null}
                <strong className="truncate text-sm font-medium text-[#202327] group-hover:text-[#1d4ed8]">
                  {formatArticleTitle(next.title)}
                </strong>
              </span>
            </span>
            <ArrowRight size={16} className="shrink-0 text-[#8a9099] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563eb]" />
          </Link>
        </Button>
      ) : (
        <span className="hidden sm:block" />
      )}
    </nav>
  );
}
