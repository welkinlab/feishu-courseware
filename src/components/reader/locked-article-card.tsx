import Link from "next/link";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { ArticleBanner } from "@/components/reader/article-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatArticleTitle, formatDate } from "@/lib/content/articles";

export function LockedArticleCard({
  title,
  summary,
  publishedAt,
  index,
  total,
  loginHref,
}: {
  title: string;
  summary: string;
  publishedAt: number;
  index: number;
  total: number;
  loginHref: string;
}) {
  return (
    <div className="space-y-8">
      <ArticleBanner variant={index} />

      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border border-[#eceef2] bg-white px-7 py-14 text-center sm:px-10 sm:py-16">
        <span className="grid size-11 place-items-center rounded-full border border-[#e6e8ec] bg-[#f7f8fa] text-[#18181b]">
          <LockKeyhole size={18} />
        </span>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#71717a]">
          <Badge variant="warning" className="text-[11px] font-medium">
            会员课程
          </Badge>
          <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <span className="text-[#d4d8e0]" aria-hidden="true">·</span>
          <span className="text-[11px] text-[#9ca3af] tabular-nums">
            更新于 {formatDate(publishedAt)}
          </span>
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-[#18181b] sm:text-2xl">
          {formatArticleTitle(title)}
        </h1>
        {summary ? (
          <p className="mt-3 max-w-sm text-sm leading-6 text-[#71717a]">{summary}</p>
        ) : null}
        <Button
          asChild
          className="mt-7 h-10 rounded-full bg-[#18181b] px-6 text-[13.5px] font-medium text-white shadow-none transition-colors hover:bg-[#27272a]"
        >
          <Link href={loginHref}>
            登录后阅读
            <ArrowRight size={14} />
          </Link>
        </Button>
      </div>
    </div>
  );
}
