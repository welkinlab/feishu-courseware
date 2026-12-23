import Link from "next/link";
import { ArrowUpRight, FileText, ShieldCheck, TriangleAlert, UsersRound } from "lucide-react";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { AddPhoneForm } from "@/components/admin/whitelist-forms";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatAuditDetail,
  formatDateTime,
  getAuditActionMeta,
} from "@/lib/audit-log-format";
import { isInitialAdminPhone } from "@/lib/auth/membership";
import { requireAdmin } from "@/lib/auth/session";
import { buildArticleVisibility } from "@/lib/content/articles";
import { loadArticleVisibility } from "@/lib/content/article-visibility";
import { getArticleFeedInfo, listPublishedArticles } from "@/lib/content/feishu-articles";
import { loadSiteSettings } from "@/lib/content/site-settings";
import { listAuditLogs } from "@/lib/db/audit-logs";
import { countActiveReaders } from "@/lib/db/users";
import { cn } from "@/lib/utils";

/** 后台概览：展示站点关键指标、站点信息卡片与最近操作动态。 */
export default async function AdminPage() {
  const admin = await requireAdmin();
  const canManageAdmins = isInitialAdminPhone(admin.phone);

  const [readers, articles, visibility, siteSettings, recentLogs] = await Promise.all([
    countActiveReaders(),
    listPublishedArticles(),
    loadArticleVisibility(),
    loadSiteSettings(),
    listAuditLogs({ limit: 8 }),
  ]);
  const feed = getArticleFeedInfo();
  const publicById = buildArticleVisibility(articles, visibility);
  const publicCount = [...publicById.values()].filter(Boolean).length;
  const permissionIssue = feed.source === "config" && Boolean(feed.warning?.includes("wiki:wiki"));
  const appId = process.env.FEISHU_APP_ID?.trim();
  const scopeUrl = appId
    ? `https://open.feishu.cn/app/${encodeURIComponent(appId)}/auth?q=wiki:wiki:readonly&op_from=openapi&token_type=tenant`
    : "https://open.feishu.cn/app";

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <header className="relative mb-5 flex flex-col items-start justify-between gap-3.5 overflow-hidden rounded-2xl border border-[#eceef2] bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_8%_0%,#eff5fc_0%,transparent_58%),radial-gradient(80%_120%_at_92%_10%,#f8f2ea_0%,transparent_56%)] opacity-85"
        />
        <div className="relative z-10 flex items-center gap-2.5">
          <h1 className="m-0 text-[20px] font-semibold tracking-tight text-[#18181b]">后台概览</h1>
          <span className="inline-flex items-center rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-[#68707a] ring-1 ring-[#eceef2]">
            {feed.source === "wiki" ? "知识库同步" : "本地兜底"}
          </span>
        </div>
        <div className="relative z-10 flex items-center gap-2">
          <AddPhoneForm canManageAdmins={canManageAdmins} />
        </div>
      </header>

      {feed.source === "config" ? (
        <Alert variant="warning" className="mb-5 rounded-2xl border-[#f5dfc0] bg-[#fffbf5]">
          <TriangleAlert />
          <AlertTitle>当前使用本地兜底列表</AlertTitle>
          <AlertDescription className="text-xs leading-5">
            知识库未同步成功{feed.warning ? `：${feed.warning.slice(0, 180)}` : "。"}
            {permissionIssue ? (
              <>
                {" "}
                <a href={scopeUrl} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                  去开通知识库读取权限
                </a>
              </>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="mb-5 grid gap-3 sm:grid-cols-3" aria-label="数据统计">
        <Link
          href="/admin/articles"
          className="group block rounded-2xl border border-[#eceef2] bg-white p-4 transition-[border-color,background-color] duration-150 hover:border-[#d4d8e0] hover:bg-[#fafbfc] sm:px-5 sm:py-4"
        >
          <div className="flex items-center justify-between">
            <p className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#71717a] transition-colors group-hover:text-[#18181b]">
              <FileText size={13} className="text-[#9ca3af]" aria-hidden="true" />
              <span>课程文章</span>
            </p>
            <ArrowUpRight
              size={14}
              className="text-[#c4c9d1] transition-[color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#18181b]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <strong className="text-[26px] font-semibold leading-none tracking-tight text-[#18181b] tabular-nums">
              {articles.length}
            </strong>
            <span className="text-xs text-[#8b929e]">篇</span>
          </div>
        </Link>

        <Link
          href="/admin/whitelist"
          className="group block rounded-2xl border border-[#eceef2] bg-white p-4 transition-[border-color,background-color] duration-150 hover:border-[#d4d8e0] hover:bg-[#fafbfc] sm:px-5 sm:py-4"
        >
          <div className="flex items-center justify-between">
            <p className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#71717a] transition-colors group-hover:text-[#18181b]">
              <UsersRound size={13} className="text-[#9ca3af]" aria-hidden="true" />
              <span>可访问用户</span>
            </p>
            <ArrowUpRight
              size={14}
              className="text-[#c4c9d1] transition-[color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#18181b]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <strong className="text-[26px] font-semibold leading-none tracking-tight text-[#18181b] tabular-nums">
              {readers}
            </strong>
            <span className="text-xs text-[#8b929e]">人</span>
          </div>
        </Link>

        <Link
          href="/admin/articles"
          className="group block rounded-2xl border border-[#eceef2] bg-white p-4 transition-[border-color,background-color] duration-150 hover:border-[#d4d8e0] hover:bg-[#fafbfc] sm:px-5 sm:py-4"
        >
          <div className="flex items-center justify-between">
            <p className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-[#71717a] transition-colors group-hover:text-[#18181b]">
              <ShieldCheck size={13} className="text-[#1690f0]" aria-hidden="true" />
              <span>公开阅读</span>
            </p>
            <ArrowUpRight
              size={14}
              className="text-[#c4c9d1] transition-[color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#18181b]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <strong className="text-[26px] font-semibold leading-none tracking-tight text-[#18181b] tabular-nums">
              {publicCount}
            </strong>
            <span className="text-xs text-[#8b929e]">篇</span>
          </div>
        </Link>
      </section>

      <Card className="mb-5 rounded-2xl border-[#eceef2] bg-white shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#f0f1f4] px-5 py-3.5 sm:px-6">
          <CardTitle className="text-[14px] font-semibold tracking-tight text-[#18181b]">
            站点信息
          </CardTitle>
          <SiteSettingsForm initialSettings={siteSettings} />
        </CardHeader>
        <CardContent className="grid gap-4 px-5 py-4 sm:grid-cols-2 sm:px-6">
          <div className="min-w-0">
            <p className="m-0 text-xs font-medium text-[#8b929e]">站点名称</p>
            <p className="m-0 mt-1 truncate text-[14px] font-medium text-[#18181b]">
              {siteSettings.siteName}
            </p>
          </div>
          <div className="min-w-0">
            <p className="m-0 text-xs font-medium text-[#8b929e]">副标题</p>
            <p className="m-0 mt-1 truncate text-[14px] font-medium text-[#18181b]">
              {siteSettings.siteSubtitle || <span className="font-normal text-[#a1a7b3]">未设置</span>}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden rounded-2xl border-[#eceef2] bg-white shadow-none">
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-[#f0f1f4] px-5 py-3.5 sm:px-6">
          <div className="flex items-baseline gap-2.5">
            <CardTitle className="text-[14px] font-semibold tracking-tight text-[#18181b]">
              最近操作
            </CardTitle>
            <CardDescription className="text-xs text-[#8b929e] tabular-nums">
              最近 {recentLogs.length} 条
            </CardDescription>
          </div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 rounded-full px-3 text-xs font-medium text-[#525866] hover:bg-[#f4f5f7] hover:text-[#18181b]"
          >
            <Link href="/admin/logs">
              <span>全部日志</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {recentLogs.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-xs text-[#71717a]">
              暂无操作记录
            </div>
          ) : (
            <div className="divide-y divide-[#f0f1f4]">
              {recentLogs.map((log) => {
                const meta = getAuditActionMeta(log.action);
                return (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1.5 px-5 py-3 transition-colors hover:bg-[#fafbfc] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "shrink-0 border-0 font-medium",
                          meta.tone === "accent"
                            ? "bg-[#eef6ff] text-[#1690f0]"
                            : meta.tone === "danger"
                              ? "bg-[#fef2f2] text-[#dc2626]"
                              : "bg-[#f2f3f5] text-[#525866]",
                        )}
                      >
                        {meta.label}
                      </Badge>
                      <span className="truncate text-[13px] font-medium text-[#18181b] tabular-nums">
                        {log.target_label}
                      </span>
                      <span className="hidden truncate text-xs text-[#8b929e] sm:inline">
                        {formatAuditDetail(log)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs text-[#8b929e] tabular-nums">
                      <span className="font-mono">{log.actor_phone}</span>
                      <span className="font-mono">{formatDateTime(log.created_at)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
