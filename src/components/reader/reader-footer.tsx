import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LoginTrigger } from "@/components/auth/login-modal-host";
import { formatArticleTitle } from "@/lib/content/articles";
import { cn } from "@/lib/utils";

export interface FooterArticleLink {
  id: string;
  title: string;
  href: string;
}

export interface ReaderFooterProps {
  siteName: string;
  siteSubtitle?: string;
  featuredArticles?: FooterArticleLink[];
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  loginHref: string;
  className?: string;
}

export function ReaderFooter({
  siteName,
  siteSubtitle,
  featuredArticles = [],
  user,
  loginHref,
  className,
}: ReaderFooterProps) {
  const gradientPrefix = useId().replace(/:/g, "");
  const featured = featuredArticles.slice(0, 4);
  const year = new Date().getFullYear();

  return (
    <footer
      className={cn(
        "relative mt-20 flex min-h-[340px] flex-col justify-between overflow-hidden border-t border-[#f0f1f4] bg-white sm:min-h-[400px]",
        className,
      )}
    >
      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] w-full object-cover"
        viewBox="0 0 1440 340"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradientPrefix}-topfade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="32%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${gradientPrefix}-sky`} cx="18%" cy="88%" r="58%">
            <stop offset="0%" stopColor="#d7e7fb" stopOpacity="0.82" />
            <stop offset="60%" stopColor="#e8f0fc" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${gradientPrefix}-sand`} cx="80%" cy="86%" r="54%">
            <stop offset="0%" stopColor="#f4e7d6" stopOpacity="0.86" />
            <stop offset="62%" stopColor="#faf2e8" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${gradientPrefix}-mist`} cx="50%" cy="100%" r="55%">
            <stop offset="0%" stopColor="#efe2ec" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="340" fill="#ffffff" />
        <rect width="1440" height="340" fill={`url(#${gradientPrefix}-sky)`} />
        <rect width="1440" height="340" fill={`url(#${gradientPrefix}-sand)`} />
        <rect width="1440" height="340" fill={`url(#${gradientPrefix}-mist)`} />
        <path
          d="M0 246 C260 198, 520 278, 820 226 C1060 184, 1265 232, 1440 202 L1440 340 L0 340 Z"
          fill="#dce6f5"
          fillOpacity="0.36"
        />
        <path
          d="M0 284 C320 242, 640 304, 980 264 C1190 240, 1335 268, 1440 256 L1440 340 L0 340 Z"
          fill="#f1e4d4"
          fillOpacity="0.44"
        />
        <rect width="1440" height="190" fill={`url(#${gradientPrefix}-topfade)`} />
      </svg>

      <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-between px-4 pb-28 pt-14 sm:px-8 xl:pb-16 xl:pt-20">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-12">
          <div className="min-w-0">
            <Link
              href="/"
              className="inline-block text-[18px] font-semibold tracking-tight text-[#18181b] transition-opacity hover:opacity-75"
            >
              {siteName}
            </Link>
            {siteSubtitle ? (
              <p className="mt-2.5 max-w-sm text-[13.5px] leading-6 text-[#71717a]">
                {siteSubtitle}
              </p>
            ) : null}
          </div>

          <div
            className={cn(
              "grid gap-8",
              featured.length > 0 ? "sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]" : "sm:grid-cols-1",
            )}
          >
            {featured.length > 0 ? (
              <div className="min-w-0">
                <h2 className="text-[12px] font-semibold tracking-tight text-[#18181b]">公开课程</h2>
                <ul className="mt-3.5 space-y-2.5">
                  {featured.map((article) => (
                    <li key={article.id} className="min-w-0">
                      <Link
                        href={article.href}
                        className="block truncate text-[13.5px] text-[#68707a] transition-colors hover:text-[#18181b]"
                      >
                        {formatArticleTitle(article.title)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="min-w-0">
              <h2 className="text-[12px] font-semibold tracking-tight text-[#18181b]">站点入口</h2>
              <ul className="mt-3.5 space-y-2.5">
                <li>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1 text-[13.5px] text-[#68707a] transition-colors hover:text-[#18181b]"
                  >
                    <span>返回首页</span>
                  </Link>
                </li>
                {!user ? (
                  <li>
                    <LoginTrigger
                      href={loginHref}
                      className="inline-flex items-center gap-1 text-[13.5px] text-[#68707a] transition-colors hover:text-[#18181b]"
                    >
                      <span>登录</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </LoginTrigger>
                  </li>
                ) : null}
                {user?.role === "ADMIN" ? (
                  <li>
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-1 text-[13.5px] text-[#68707a] transition-colors hover:text-[#18181b]"
                    >
                      <span>管理后台</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-2 border-t border-[#18181b]/[0.06] pt-6 text-xs text-[#8b929e]">
          <span>
            © {year} {siteName}
          </span>
        </div>
      </div>
    </footer>
  );
}
