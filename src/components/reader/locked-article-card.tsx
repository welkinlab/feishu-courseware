import { ArrowRight, LockKeyhole } from "lucide-react";
import { LoginTrigger } from "@/components/auth/login-modal-host";
import { ArticleBanner } from "@/components/reader/article-banner";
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

      <div className="relative mx-auto flex max-w-lg flex-col items-center justify-center overflow-hidden rounded-[22px] border border-[#eceef2] bg-white px-7 py-14 text-center shadow-[0_12px_36px_rgba(15,23,42,0.04)] sm:px-10 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(80%_100%_at_50%_0%,#f3f6fb_0%,transparent_75%)]"
        />
        <span className="relative z-10 grid size-11 place-items-center rounded-full border border-[#e6e8ec] bg-white text-[#18181b] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <LockKeyhole size={17} />
        </span>
        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#8b929e]">
          <span className="font-medium text-[#525866]">会员课程</span>
          <span className="text-[#d4d8e0]" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <span className="text-[#d4d8e0]" aria-hidden="true">·</span>
          <span className="tabular-nums">更新于 {formatDate(publishedAt)}</span>
        </div>
        <h1 className="relative z-10 mt-3 text-xl font-semibold tracking-tight text-[#18181b] sm:text-2xl">
          {formatArticleTitle(title)}
        </h1>
        {summary ? (
          <p className="relative z-10 mt-3 max-w-sm text-[13.5px] leading-6 text-[#71717a]">
            {summary}
          </p>
        ) : null}
        <Button
          asChild
          className="group relative z-10 mt-7 h-10 rounded-full bg-[#18181b] px-6 text-[13.5px] font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.98]"
        >
          <LoginTrigger href={loginHref}>
            登录后阅读
            <ArrowRight
              size={14}
              className="transition-transform duration-150 group-hover:translate-x-0.5"
            />
          </LoginTrigger>
        </Button>
      </div>
    </div>
  );
}
