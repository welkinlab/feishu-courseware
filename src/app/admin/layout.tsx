import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminToastViewport } from "@/components/admin/admin-toast";
import { UserMenu } from "@/components/auth/user-menu";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/session";
import { listPublishedArticles } from "@/lib/content/feishu-articles";
import { loadSiteSettings } from "@/lib/content/site-settings";
import { countAuditLogs } from "@/lib/db/audit-logs";
import { countActiveReaders } from "@/lib/db/users";

export const metadata: Metadata = { title: "管理后台" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [admin, siteSettings, articles, readerCount, logCount] = await Promise.all([
    requireAdmin(),
    loadSiteSettings(),
    listPublishedArticles(),
    countActiveReaders(),
    countAuditLogs(),
  ]);

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-white">
      <header className="sticky top-0 z-30 border-b border-[#f0f1f4] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin"
              className="flex min-w-0 items-baseline gap-2 transition-opacity hover:opacity-75"
            >
              <span className="truncate text-[16px] font-semibold tracking-tight text-[#18181b]">
                {siteSettings.siteName}
              </span>
              <span className="hidden text-xs text-[#d4d8e0] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden shrink-0 text-xs font-medium text-[#71717a] sm:inline">
                管理后台
              </span>
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-full border-[#e6e8ec] bg-white px-3.5 text-xs font-medium text-[#525866] shadow-none transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
            >
              <Link href="/">
                <span>查看网站</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </Button>
            <UserMenu user={{ phone: admin.phone, role: admin.role }} />
          </div>
        </div>

        <div className="border-t border-[#f0f1f4] px-4 py-2 lg:hidden">
          <AdminNav
            articleCount={articles.length}
            readerCount={readerCount}
            logCount={logCount}
            className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-8 lg:grid lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-12">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] pt-6 lg:block">
          <div className="mb-2.5 px-3 text-[12px] font-semibold tracking-tight text-[#18181b]">
            工作台
          </div>
          <AdminNav
            articleCount={articles.length}
            readerCount={readerCount}
            logCount={logCount}
            className="grid gap-1"
          />
        </aside>

        <main className="min-w-0 pb-16 pt-5 lg:pt-6">{children}</main>
      </div>
      <AdminToastViewport />
    </div>
  );
}
