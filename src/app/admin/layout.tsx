import Link from "next/link";
import type { Metadata } from "next";
import { Eye, ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogoutButton } from "@/components/auth/logout-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { maskPhone } from "@/lib/auth/phone";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "管理后台" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div className="min-h-screen bg-[#f7f8fa] lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-[#e3e6ea] bg-white p-5 lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 rounded-lg px-2 py-1">
          <span className="grid size-9 place-items-center rounded-lg bg-[#2563eb] text-white"><ShieldCheck size={18} /></span>
          <span>
            <strong className="block text-sm font-semibold text-[#202327]">课件后台</strong>
            <small className="block text-xs tracking-[0.14em] text-[#5f6670]">ADMIN CONSOLE</small>
          </span>
        </Link>

        <div className="mt-8 px-3 text-xs font-medium tracking-[0.12em] text-[#5f6670]">工作台</div>
        <AdminNav className="mt-2 grid gap-1" />

        <div className="mt-auto grid gap-4 border-t border-[#eceef2] pt-4">
          <Button asChild variant="ghost" size="sm" className="justify-start gap-2.5 px-3 text-xs font-normal text-[#5f6670] hover:bg-[#f5f7fa] hover:text-[#1d4ed8]">
            <Link href="/"><Eye size={15} />查看网站</Link>
          </Button>
          <div className="flex items-center gap-2 px-1">
            <Avatar className="size-8">
              <AvatarFallback className="bg-[#e8efff] text-xs font-medium text-[#1d4ed8]">{admin.phone.slice(-2)}</AvatarFallback>
            </Avatar>
            <strong className="min-w-0 flex-1 truncate text-xs font-medium text-[#646a73] tabular-nums">{maskPhone(admin.phone)}</strong>
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-[#e3e6ea] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link href="/admin" className="flex items-center gap-2.5 rounded-lg">
              <span className="grid size-9 place-items-center rounded-lg bg-[#2563eb] text-white"><ShieldCheck size={18} /></span>
              <span className="text-sm font-semibold text-[#4b5157]">课件后台</span>
            </Link>
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon" className="text-[#5f6670] hover:bg-[#f5f7fa]">
                <Link href="/" aria-label="查看网站"><Eye size={16} /></Link>
              </Button>
              <LogoutButton />
            </div>
          </div>
          <AdminNav className="mt-3 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" />
        </header>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
