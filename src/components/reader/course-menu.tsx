"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SidebarArticle } from "@/components/reader/course-sidebar";

const CourseMenuPanel = dynamic(
  () => import("./course-menu-panel").then((module) => module.CourseMenuPanel),
  { ssr: false, loading: () => null },
);

export function CourseMenu(props: {
  articles: SidebarArticle[];
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="打开课程目录"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="size-9 shrink-0 rounded-lg text-[#525866] hover:bg-[#f4f5f7] hover:text-[#18181b] xl:hidden"
      >
        <Menu size={19} />
      </Button>
      {open ? (
        <CourseMenuPanel {...props} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
