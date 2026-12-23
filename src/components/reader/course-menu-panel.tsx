"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarContent } from "@/components/reader/course-sidebar";
import type { SidebarArticle } from "@/components/reader/course-sidebar";

export function CourseMenuPanel({
  articles,
  selectedId,
  user,
  siteName,
  siteSubtitle,
  onClose,
}: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
  onClose: () => void;
}) {
  return (
    <Sheet
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <SheetContent
        side="left"
        showCloseButton={false}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-[min(86vw,320px)] max-w-none gap-0 border-r p-0"
      >
        <SheetTitle className="sr-only">课程目录</SheetTitle>
        <SheetDescription className="sr-only">浏览课程文章</SheetDescription>
        <SidebarContent
          articles={articles}
          selectedId={selectedId}
          user={user}
          siteName={siteName}
          siteSubtitle={siteSubtitle}
          showBrand
          onNavigate={onClose}
        />
        <SheetClose asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="关闭课程目录"
            className="absolute right-3 top-4 z-10 size-9 rounded-lg text-[#5f6670] hover:bg-[#eef1f5] hover:text-[#202327]"
          >
            <X size={16} />
          </Button>
        </SheetClose>
      </SheetContent>
    </Sheet>
  );
}
