"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "概览", icon: LayoutDashboard },
  { href: "/admin/whitelist", label: "手机号白名单", icon: UsersRound },
];

export function AdminNav({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav className={className} aria-label="后台导航">
      {navItems.map((item) => {
        const active = pathname === item.href;
        const NavIcon = item.icon;
        return (
          <Button
            key={item.href}
            asChild
            variant="ghost"
            size="sm"
            aria-current={active ? "page" : undefined}
            className={cn(
              "h-auto justify-start gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium",
              active
                ? "bg-[#e8efff] text-[#1d4ed8] hover:bg-[#e8efff] hover:text-[#1d4ed8]"
                : "text-[#5f6670] hover:bg-[#f5f7fa] hover:text-[#202327]",
            )}
          >
            <Link href={item.href}>
              <NavIcon size={16} strokeWidth={active ? 2.2 : 1.8} />
              {item.label}
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}
