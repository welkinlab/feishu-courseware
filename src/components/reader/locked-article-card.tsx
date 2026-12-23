import Link from "next/link";
import { ArrowRight, CalendarDays, LockKeyhole } from "lucide-react";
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
    <div className="paper-grid relative flex min-h-[calc(100dvh-16rem)] items-center justify-center overflow-hidden rounded-2xl border border-[#eceef2] px-5 py-12">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,#ffffff_85%)]"
        aria-hidden="true"
      />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-[#e6e9ef] bg-white/95 px-7 py-9 text-center shadow-[0_14px_40px_rgba(15,23,42,0.06)] backdrop-blur-sm sm:px-10 sm:py-11">
        <span className="grid size-13 place-items-center rounded-2xl border border-[#dbe7ff] bg-gradient-to-b from-[#f4f8ff] to-[#e8efff] text-[#2563eb] shadow-[0_6px_16px_rgba(37,99,235,0.12)]">
          <LockKeyhole size={20} />
        </span>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-[#6b7280]">
          <Badge variant="warning" className="text-[11px] font-medium tracking-[0.08em]">
            会员课程
          </Badge>
          <span className="font-mono text-[11px] text-[#8a9099] tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <span className="text-[#d5d9de]" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#8a9099] tabular-nums">
            <CalendarDays size={11} />
            {formatDate(publishedAt)}
          </span>
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-[#17191c] sm:text-2xl">
          {formatArticleTitle(title)}
        </h1>
        {summary ? (
          <p className="mt-3 max-w-sm text-sm leading-6 text-[#5f6670]">{summary}</p>
        ) : null}
        <Button
          asChild
          className="mt-7 h-11 rounded-xl bg-[#2563eb] px-6 text-sm font-medium shadow-[0_6px_16px_rgba(37,99,235,0.22)] transition-all hover:bg-[#1d4ed8] hover:shadow-[0_8px_20px_rgba(37,99,235,0.28)]"
        >
          <Link href={loginHref}>
            登录后阅读
            <ArrowRight size={15} />
          </Link>
        </Button>
      </div>
    </div>
  );
}
