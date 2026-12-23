"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Search, Shield, X } from "lucide-react";
import { showAdminToast } from "@/components/admin/admin-toast";
import { EditWhitelistUserDialog, TogglePhoneForm } from "@/components/admin/whitelist-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isUserExpired } from "@/lib/auth/membership";
import { formatDate } from "@/lib/content/articles";
import type { UserRow } from "@/lib/db/models";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "active" | "expired" | "disabled";

function getUserStatus(user: UserRow, now: number): Exclude<StatusFilter, "all"> {
  if (user.disabled_at) return "disabled";
  if (isUserExpired(user, now)) return "expired";
  return "active";
}

function formatExpiryLabel(user: UserRow): string {
  if (user.role === "ADMIN" || user.expires_at === null) return "永久";
  return formatDate(user.expires_at);
}

function getExpiringSoonDays(user: UserRow, now: number): number | null {
  if (user.role === "ADMIN" || user.expires_at === null) return null;
  const diff = user.expires_at - now;
  if (diff <= 0) return null;
  const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
  return days <= 30 ? days : null;
}

export function WhitelistTable({
  users,
  currentAdminId,
  initialAdminPhone,
  canManageAdmins = false,
  nowTimestamp,
}: {
  users: UserRow[];
  currentAdminId?: string;
  initialAdminPhone?: string;
  canManageAdmins?: boolean;
  nowTimestamp?: number;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [referenceNow] = useState(() => nowTimestamp ?? Date.now());

  const counts = useMemo(() => {
    let active = 0;
    let expired = 0;
    let disabled = 0;
    for (const user of users) {
      const status = getUserStatus(user, referenceNow);
      if (status === "active") active += 1;
      else if (status === "expired") expired += 1;
      else disabled += 1;
    }
    return { active, expired, disabled };
  }, [referenceNow, users]);

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return users.filter((user) => {
      const status = getUserStatus(user, referenceNow);
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      const roleLabel = user.role === "ADMIN" ? "管理员" : "读者";
      return (
        user.phone.toLowerCase().includes(normalizedQuery) ||
        roleLabel.includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, referenceNow, statusFilter, users]);

  const handleCopy = async (id: string, phone: string) => {
    try {
      await navigator.clipboard?.writeText(phone);
      setCopiedId(id);
      showAdminToast(`已复制 ${phone}`);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1500);
    } catch {
      // 剪贴板不可用时静默忽略
    }
  };

  const tabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: "all", label: "全部", count: users.length },
    { key: "active", label: "可登录", count: counts.active },
    { key: "expired", label: "已过期", count: counts.expired },
    { key: "disabled", label: "已停用", count: counts.disabled },
  ];

  return (
    <div>
      {users.length > 0 ? (
        <div className="flex flex-col gap-3 border-b border-[#f0f1f4] bg-[#fafbfc]/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div
            role="tablist"
            aria-label="按状态筛选白名单"
            className="inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full bg-[#f0f1f4]/90 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.key)}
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

          <div className="relative w-full sm:w-56">
            <Search
              size={13}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
              }}
              placeholder="搜索手机号或角色"
              aria-label="搜索白名单手机号"
              className="h-8 w-full rounded-full border border-[#e6e8ec] bg-white pl-8 pr-8 text-xs text-[#18181b] placeholder:text-[#9ca3af] tabular-nums transition-[border-color,box-shadow] focus:border-[#18181b] focus:outline-none focus:ring-2 focus:ring-[#18181b]/8 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                aria-label="清空手机号搜索"
                onClick={() => setQuery("")}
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
            <TableHead className="pl-5 text-xs font-medium text-[#71717a] sm:pl-6">手机号</TableHead>
            <TableHead className="hidden text-xs font-medium text-[#71717a] sm:table-cell">角色</TableHead>
            <TableHead className="hidden text-xs font-medium text-[#71717a] md:table-cell">有效期</TableHead>
            <TableHead className="text-xs font-medium text-[#71717a]">状态</TableHead>
            <TableHead className="hidden text-xs font-medium text-[#71717a] lg:table-cell">最近登录</TableHead>
            <TableHead className="pr-5 text-right text-xs font-medium text-[#71717a] sm:pr-6">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={6} className="h-32 text-center text-xs text-[#71717a]">
                暂无白名单用户
              </TableCell>
            </TableRow>
          ) : filtered.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={6} className="h-32 text-center">
                <div className="flex flex-col items-center justify-center gap-2">
                  <span className="text-xs text-[#71717a]">没有匹配的手机号</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("all");
                    }}
                    className="h-7 rounded-full px-3 text-xs text-[#18181b] hover:bg-[#f2f3f5]"
                  >
                    重置筛选
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            filtered.map((user) => {
              const copied = copiedId === user.id;
              const status = getUserStatus(user, referenceNow);
              const isSelf = Boolean(currentAdminId && user.id === currentAdminId);
              const isInitialAdmin = Boolean(
                user.role === "ADMIN" &&
                  initialAdminPhone &&
                  user.phone === initialAdminPhone,
              );
              const expiryLabel = formatExpiryLabel(user);
              const expiringSoonDays = getExpiringSoonDays(user, referenceNow);

              return (
                <TableRow key={user.id} className="border-[#f0f1f4] hover:bg-[#fafbfc]">
                  <TableCell className="pl-5 sm:pl-6">
                    <div className="flex items-center gap-1.5">
                      <strong className="font-mono text-[13.5px] font-medium text-[#18181b] tabular-nums">
                        {user.phone}
                      </strong>
                      <button
                        type="button"
                        aria-label={`复制手机号 ${user.phone}`}
                        onClick={() => void handleCopy(user.id, user.phone)}
                        className="grid size-6 place-items-center rounded-md text-[#9ca3af] transition-colors hover:bg-[#f0f1f4] hover:text-[#18181b]"
                      >
                        {copied ? (
                          <Check size={12} className="text-[#1690f0]" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                      {isSelf ? (
                        <span className="rounded-full bg-[#f2f3f5] px-1.5 py-0.5 text-[10px] font-medium text-[#68707a]">
                          当前
                        </span>
                      ) : null}
                    </div>
                    <span className="mt-0.5 block text-xs text-[#8b929e] sm:hidden">
                      {user.role === "ADMIN" ? "管理员" : "读者"} · {expiryLabel}
                    </span>
                  </TableCell>

                  <TableCell className="hidden text-xs text-[#68707a] sm:table-cell">
                    {user.role === "ADMIN" ? (
                      <Badge
                        variant="secondary"
                        className="inline-flex items-center gap-1 border-0 bg-[#f2f3f5] font-medium text-[#18181b]"
                      >
                        {isInitialAdmin ? (
                          <Shield size={10} className="text-[#1690f0]" aria-hidden="true" />
                        ) : null}
                        <span>{isInitialAdmin ? "初始管理员" : "管理员"}</span>
                      </Badge>
                    ) : (
                      "读者"
                    )}
                  </TableCell>

                  <TableCell className="hidden text-xs tabular-nums md:table-cell">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          status === "expired"
                            ? "font-medium text-[#d97706]"
                            : user.role === "ADMIN" || user.expires_at === null
                              ? "text-[#8b929e]"
                              : "text-[#525866]",
                        )}
                      >
                        {expiryLabel}
                      </span>
                      {expiringSoonDays !== null ? (
                        <span className="rounded-full bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-medium text-[#d97706]">
                          剩 {expiringSoonDays} 天
                        </span>
                      ) : null}
                    </div>
                  </TableCell>

                  <TableCell>
                    {status === "disabled" ? (
                      <Badge
                        variant="secondary"
                        className="border-0 bg-[#f2f3f5] font-medium text-[#71717a]"
                      >
                        已停用
                      </Badge>
                    ) : status === "expired" ? (
                      <Badge
                        variant="secondary"
                        className="border-0 bg-[#fff7ed] font-medium text-[#d97706]"
                      >
                        已过期
                      </Badge>
                    ) : (
                      <Badge
                        variant="success"
                        className="border-0 bg-[#eef6ff] font-medium text-[#1690f0]"
                      >
                        可登录
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell className="hidden text-xs text-[#8b929e] tabular-nums lg:table-cell">
                    {user.last_login_at ? formatDate(user.last_login_at) : "尚未登录"}
                  </TableCell>

                  <TableCell className="pr-5 text-right sm:pr-6">
                    {isInitialAdmin || (user.role === "ADMIN" && !canManageAdmins) ? (
                      <span className="text-xs text-[#b5bac2]">
                        {isInitialAdmin ? "受保护" : "—"}
                      </span>
                    ) : (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <EditWhitelistUserDialog
                          user={user}
                          isSelf={isSelf}
                          isInitialAdmin={isInitialAdmin}
                          canManageAdmins={canManageAdmins}
                          isExpired={status === "expired"}
                        />
                        {!isSelf ? (
                          <TogglePhoneForm
                            id={user.id}
                            phone={user.phone}
                            disabled={Boolean(user.disabled_at)}
                            role={user.role}
                          />
                        ) : null}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
