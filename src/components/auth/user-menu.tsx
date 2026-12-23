"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { ChevronDown, FileText, LayoutDashboard, Loader2, LogOut, ScrollText, ShieldCheck } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { maskPhone } from "@/lib/auth/phone";
import { cn } from "@/lib/utils";

function MenuLogoutSubmit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#525866] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b] disabled:opacity-50"
    >
      {pending ? (
        <Loader2 size={14} className="shrink-0 animate-spin text-[#71717a]" aria-hidden="true" />
      ) : (
        <LogOut size={14} className="shrink-0 text-[#71717a]" aria-hidden="true" />
      )}
      <span>{pending ? "退出中…" : "退出"}</span>
    </button>
  );
}

export function UserMenu({
  user,
}: {
  user: { phone: string; role: "ADMIN" | "READER" };
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const masked = maskPhone(user.phone);
  const tail = user.phone.slice(-2);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="个人中心"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-2.5 text-[13px] font-medium text-[#18181b] transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98]",
          open
            ? "border-[#cfd4dc] bg-[#f4f5f7] shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
            : "border-[#e6e8ec] bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#d4d8e0] hover:bg-[#f7f8fa]",
        )}
      >
        <Avatar className="size-6 shrink-0">
          <AvatarFallback className="bg-[#18181b] text-[10px] font-semibold text-white">
            {tail}
          </AvatarFallback>
        </Avatar>
        <span className="hidden text-[12.5px] text-[#3f3f46] tabular-nums sm:inline">
          {masked}
        </span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={cn(
            "shrink-0 text-[#8b929e] transition-transform duration-150",
            open ? "rotate-180 text-[#18181b]" : "",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="个人中心菜单"
          className="animate-lumno-peek-in absolute right-0 top-[calc(100%+8px)] z-50 w-[236px] overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-[0_18px_40px_rgba(15,23,42,0.10),0_2px_8px_rgba(15,23,42,0.04)]"
        >
          <div className="border-b border-[#f0f1f4] bg-gradient-to-b from-[#f8f9fb] to-white px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="bg-[#18181b] text-xs font-semibold text-white">
                  {tail}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-[13px] font-semibold text-[#18181b] tabular-nums">
                  {masked}
                </p>
                <div className="mt-1">
                  <Badge
                    variant={user.role === "ADMIN" ? "secondary" : "outline"}
                    className={
                      user.role === "ADMIN"
                        ? "bg-[#eef6ff] px-1.5 py-0 text-[10px] font-medium text-[#1690f0]"
                        : "border-[#e6e8ec] bg-white px-1.5 py-0 text-[10px] font-medium text-[#68707a]"
                    }
                  >
                    {user.role === "ADMIN" ? "管理员" : "会员"}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-0.5 p-1.5">
            {user.role === "ADMIN" ? (
              <>
                <Link
                  href="/admin"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#3f3f46] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b]"
                >
                  <LayoutDashboard size={14} className="shrink-0 text-[#71717a]" aria-hidden="true" />
                  <span>管理后台</span>
                </Link>
                <Link
                  href="/admin/articles"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#3f3f46] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b]"
                >
                  <FileText size={14} className="shrink-0 text-[#71717a]" aria-hidden="true" />
                  <span>文章公开设置</span>
                </Link>
                <Link
                  href="/admin/whitelist"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#3f3f46] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b]"
                >
                  <ShieldCheck size={14} className="shrink-0 text-[#71717a]" aria-hidden="true" />
                  <span>白名单管理</span>
                </Link>
                <Link
                  href="/admin/logs"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#3f3f46] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b]"
                >
                  <ScrollText size={14} className="shrink-0 text-[#71717a]" aria-hidden="true" />
                  <span>操作日志</span>
                </Link>
                <div className="my-1 h-px bg-[#f0f1f4]" role="separator" />
              </>
            ) : null}

            <form action={logoutAction} className="contents">
              <MenuLogoutSubmit />
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
