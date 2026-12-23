"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  formatAuditDetail,
  formatDateTime,
  getAuditActionMeta,
  type AuditLogCategory,
} from "@/lib/audit-log-format";
import type { AuditLogRow } from "@/lib/db/models";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

export function AuditLogTable({ logs }: { logs: AuditLogRow[] }) {
  const [category, setCategory] = useState<AuditLogCategory>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    let whitelist = 0;
    let content = 0;
    let auth = 0;
    for (const log of logs) {
      const cat = getAuditActionMeta(log.action).category;
      if (cat === "whitelist") whitelist += 1;
      else if (cat === "content") content += 1;
      else auth += 1;
    }
    return { whitelist, content, auth };
  }, [logs]);

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      const meta = getAuditActionMeta(log.action);
      if (category !== "all" && meta.category !== category) return false;
      if (!normalizedQuery) return true;
      const detail = formatAuditDetail(log).toLowerCase();
      return (
        log.actor_phone.toLowerCase().includes(normalizedQuery) ||
        log.target_label.toLowerCase().includes(normalizedQuery) ||
        meta.label.toLowerCase().includes(normalizedQuery) ||
        detail.includes(normalizedQuery)
      );
    });
  }, [category, logs, normalizedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const tabs: Array<{ key: AuditLogCategory; label: string; count: number }> = [
    { key: "all", label: "全部", count: logs.length },
    { key: "whitelist", label: "白名单", count: counts.whitelist },
    { key: "content", label: "站点与文章", count: counts.content },
    { key: "auth", label: "登录退出", count: counts.auth },
  ];

  const handleCategoryChange = (next: AuditLogCategory) => {
    setCategory(next);
    setPage(1);
  };

  const handleQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
  };

  return (
    <div>
      {logs.length > 0 ? (
        <div className="flex flex-col gap-3 border-b border-[#f0f1f4] bg-[#fafbfc]/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div
            role="tablist"
            aria-label="按类型筛选操作日志"
            className="inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full bg-[#f0f1f4]/90 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((tab) => {
              const active = category === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(tab.key)}
                  className={cn(
                    "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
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
              onChange={(event) => handleQueryChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") handleQueryChange("");
              }}
              placeholder="搜索手机号、对象或动作"
              aria-label="搜索操作日志"
              className="h-8 w-full rounded-full border border-[#e6e8ec] bg-white pl-8 pr-8 text-xs text-[#18181b] placeholder:text-[#9ca3af] tabular-nums transition-[border-color,box-shadow] focus:border-[#18181b] focus:outline-none focus:ring-2 focus:ring-[#18181b]/8 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="清空日志搜索"
                onClick={() => handleQueryChange("")}
                className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-[#8b929e] transition-colors hover:bg-[#f2f3f5] hover:text-[#18181b]"
              >
                <X size={12} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Table containerClassName="rounded-none border-0">
        <TableHeader className="bg-[#fafbfc]">
          <TableRow className="border-[#f0f1f4] hover:bg-transparent">
            <TableHead className="pl-5 text-xs font-medium text-[#71717a] sm:pl-6">时间</TableHead>
            <TableHead className="text-xs font-medium text-[#71717a]">操作人</TableHead>
            <TableHead className="text-xs font-medium text-[#71717a]">动作</TableHead>
            <TableHead className="hidden text-xs font-medium text-[#71717a] md:table-cell">对象</TableHead>
            <TableHead className="hidden pr-5 text-xs font-medium text-[#71717a] sm:table-cell sm:pr-6">
              详情
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={5} className="h-32 text-center text-xs text-[#71717a]">
                暂无操作日志
              </TableCell>
            </TableRow>
          ) : pageItems.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={5} className="h-32 text-center">
                <div className="flex flex-col items-center justify-center gap-2">
                  <span className="text-xs text-[#71717a]">没有匹配的日志记录</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCategory("all");
                      setQuery("");
                      setPage(1);
                    }}
                    className="h-7 rounded-full px-3 text-xs text-[#18181b] hover:bg-[#f2f3f5]"
                  >
                    重置筛选
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            pageItems.map((log) => {
              const meta = getAuditActionMeta(log.action);
              const detailText = formatAuditDetail(log);
              return (
                <TableRow key={log.id} className="border-[#f0f1f4] hover:bg-[#fafbfc]">
                  <TableCell className="whitespace-nowrap pl-5 font-mono text-xs text-[#8b929e] tabular-nums sm:pl-6">
                    {formatDateTime(log.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQueryChange(log.actor_phone)}
                        title="按该手机号筛选"
                        className="font-mono text-[13px] font-medium text-[#18181b] tabular-nums transition-colors hover:text-[#1690f0] hover:underline"
                      >
                        {log.actor_phone}
                      </button>
                      {log.actor_role === "ADMIN" ? (
                        <span className="hidden rounded-full bg-[#f2f3f5] px-1.5 py-0.5 text-[10px] font-medium text-[#525866] sm:inline">
                          管理员
                        </span>
                      ) : (
                        <span className="hidden rounded-full bg-[#fafbfc] px-1.5 py-0.5 text-[10px] font-medium text-[#8b929e] ring-1 ring-[#eceef2] sm:inline">
                          会员
                        </span>
                      )}
                    </div>
                    <p className="m-0 mt-0.5 truncate text-xs text-[#8b929e] sm:hidden">
                      {log.target_label} · {detailText}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "border-0 font-medium",
                        meta.tone === "accent"
                          ? "bg-[#eef6ff] text-[#1690f0]"
                          : meta.tone === "danger"
                            ? "bg-[#fef2f2] text-[#dc2626]"
                            : "bg-[#f2f3f5] text-[#525866]",
                      )}
                    >
                      {meta.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden max-w-[200px] truncate text-xs font-medium text-[#3f3f46] tabular-nums md:table-cell">
                    {log.target_label}
                  </TableCell>
                  <TableCell className="hidden max-w-[280px] truncate pr-5 text-xs text-[#68707a] tabular-nums sm:table-cell sm:pr-6">
                    {detailText}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-[#f0f1f4] px-5 py-3 text-xs text-[#71717a] sm:px-6">
          <span className="tabular-nums">
            第 {safePage} / {totalPages} 页 · 共 {filtered.length} 条
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 rounded-full border-[#e6e8ec] px-2.5 text-xs text-[#525866] shadow-none hover:bg-[#f7f8fa]"
            >
              <ChevronLeft size={13} aria-hidden="true" />
              <span>上一页</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 rounded-full border-[#e6e8ec] px-2.5 text-xs text-[#525866] shadow-none hover:bg-[#f7f8fa]"
            >
              <span>下一页</span>
              <ChevronRight size={13} aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
