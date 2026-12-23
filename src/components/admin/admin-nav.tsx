"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, ScrollText, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

export function AdminNav({
  className,
  articleCount,
  readerCount,
  logCount,
}: {
  className?: string;
  articleCount?: number;
  readerCount?: number;
  logCount?: number;
}) {
  const pathname = usePathname();

  const navItems = [
    { href: "/admin", label: "概览", icon: LayoutDashboard },
    { href: "/admin/articles", label: "文章公开设置", icon: FileText, count: articleCount },
    { href: "/admin/whitelist", label: "手机号白名单", icon: UsersRound, count: readerCount },
    { href: "/admin/logs", label: "操作日志", icon: ScrollText, count: logCount },
  ];

  return (
    <nav className={className} aria-label="后台导航">
      {navItems.map((item) => {
        const active = pathname === item.href;
        const NavIcon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[36px] shrink-0 items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13.5px] leading-5 transition-[background-color,color] duration-150",
              active
                ? "bg-[#f2f3f5] font-medium text-[#18181b]"
                : "font-normal text-[#68707a] hover:bg-[#f7f8fa] hover:text-[#18181b]",
            )}
          >
            <span className="inline-flex items-center gap-2.5">
              <NavIcon
                size={15}
                strokeWidth={active ? 2 : 1.75}
                className={active ? "text-[#18181b]" : "text-[#8b929e]"}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  active ? "text-[#525866]" : "text-[#9ca3af]",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
