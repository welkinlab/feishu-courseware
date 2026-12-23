"use client";

import { useEffect, useState } from "react";
import { BookOpen, ChevronUp, List, X } from "lucide-react";
import { SidebarContent, type SidebarArticle } from "./course-sidebar";
import type { DirectoryEntry } from "./feishu-doc";
import { cn } from "@/lib/utils";

export const OUTLINE_CHANGE_EVENT = "courseware:outline-change";
export const OUTLINE_JUMP_EVENT = "courseware:outline-jump";

export interface OutlineChangeDetail {
  articleSlug: string;
  headings: DirectoryEntry[];
  activeAnchor?: string | null;
}

export function MobileDock({
  articles,
  selectedId,
  articleSlug,
  user,
  siteName,
  siteSubtitle,
}: {
  articles: SidebarArticle[];
  selectedId?: string;
  articleSlug?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
  siteName?: string;
  siteSubtitle?: string;
}) {
  const [sheet, setSheet] = useState<"pages" | "outline" | null>(null);
  const [outline, setOutline] = useState<{
    articleSlug?: string;
    headings: DirectoryEntry[];
    activeAnchor: string | null;
  }>({
    articleSlug,
    headings: [],
    activeAnchor: null,
  });

  const activeHeadings = outline.articleSlug === articleSlug ? outline.headings : [];
  const firstAnchor = activeHeadings.find((item) => item.anchor)?.anchor ?? null;
  const activeAnchor =
    (outline.articleSlug === articleSlug ? outline.activeAnchor : null) ?? firstAnchor;
  const activeHeading =
    activeHeadings.find((item) => item.anchor && item.anchor === activeAnchor) ??
    activeHeadings[0];

  useEffect(() => {
    const handleOutlineChange = (event: Event) => {
      const detail = (event as CustomEvent<OutlineChangeDetail>).detail;
      if (!detail) return;
      setOutline((previous) => ({
        articleSlug: detail.articleSlug,
        headings: detail.headings,
        activeAnchor:
          detail.activeAnchor !== undefined
            ? detail.activeAnchor
            : previous.articleSlug === detail.articleSlug
              ? previous.activeAnchor
              : null,
      }));
    };

    window.addEventListener(OUTLINE_CHANGE_EVENT, handleOutlineChange);
    return () => window.removeEventListener(OUTLINE_CHANGE_EVENT, handleOutlineChange);
  }, []);

  useEffect(() => {
    if (!sheet) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheet(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [sheet]);

  const handleJump = (anchor: string) => {
    setOutline((previous) => ({ ...previous, activeAnchor: anchor }));
    window.dispatchEvent(
      new CustomEvent(OUTLINE_JUMP_EVENT, { detail: { articleSlug, anchor } }),
    );
    setSheet(null);
  };

  const hasOutline = activeHeadings.length > 0;

  return (
    <>
      <div
        className={cn(
          "fixed bottom-[max(18px,calc(env(safe-area-inset-bottom)+12px))] left-1/2 z-30 flex h-11 -translate-x-1/2 items-stretch rounded-full border border-black/[0.08] bg-white/94 shadow-[0_10px_28px_rgba(15,23,42,0.10),0_1px_2px_rgba(15,23,42,0.05)] backdrop-blur-lg xl:hidden",
          hasOutline ? "w-[min(420px,calc(100vw-28px))]" : "w-auto",
        )}
        role="region"
        aria-label="快捷导航栏"
      >
        <button
          type="button"
          onClick={() => setSheet("pages")}
          className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium text-[#525866] transition-[color,transform] duration-150 hover:text-[#18181b] active:scale-[0.98]"
        >
          <BookOpen size={15} className="shrink-0" aria-hidden="true" />
          <span>目录</span>
        </button>

        {hasOutline ? (
          <button
            type="button"
            onClick={() => setSheet("outline")}
            className="relative flex min-w-0 flex-1 items-center gap-2 rounded-full pl-3.5 pr-3.5 text-left text-[13.5px] text-[#525866] transition-[color,transform] duration-150 before:absolute before:bottom-3 before:left-0 before:top-3 before:w-px before:bg-[#e6e8ec] hover:text-[#18181b] active:scale-[0.99]"
          >
            <List size={15} className="shrink-0 text-[#71717a]" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-medium text-[#18181b]">
              {activeHeading?.text ?? "本文目录"}
            </span>
            <ChevronUp size={15} className="ml-auto shrink-0 text-[#8b929e]" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {sheet ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/24 backdrop-blur-[3px] xl:hidden"
          onClick={() => setSheet(null)}
          role="dialog"
          aria-modal="true"
          aria-label={sheet === "pages" ? "课程目录面板" : "本文目录面板"}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className={cn(
              "animate-lumno-sheet-in flex w-full max-w-[560px] flex-col overflow-hidden rounded-t-[20px] bg-white pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-10px_36px_rgba(15,23,42,0.12)]",
              sheet === "pages" ? "h-[min(84dvh,680px)]" : "max-h-[min(68dvh,500px)]",
            )}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#f0f1f4] px-5 py-3.5">
              <span className="text-[15px] font-semibold tracking-tight text-[#18181b]">
                {sheet === "pages" ? "课程目录" : "本文目录"}
              </span>
              <button
                type="button"
                aria-label="关闭导航面板"
                onClick={() => setSheet(null)}
                className="grid size-8 place-items-center rounded-lg text-[#71717a] transition-colors hover:bg-[#f4f5f7] hover:text-[#18181b]"
              >
                <X size={16} />
              </button>
            </div>

            {sheet === "pages" ? (
              <div className="min-h-0 flex-1 overflow-hidden px-4 pt-3">
                <SidebarContent
                  articles={articles}
                  selectedId={selectedId}
                  user={user}
                  siteName={siteName}
                  siteSubtitle={siteSubtitle}
                  showBrand={false}
                  inSheet
                  onNavigate={() => setSheet(null)}
                />
              </div>
            ) : (
              <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2.5" aria-label="移动端本文目录">
                <div className="grid gap-0.5">
                  {activeHeadings.map((heading, index) => {
                    const isActive = Boolean(heading.anchor && activeAnchor === heading.anchor);
                    return (
                      <button
                        key={`${heading.anchor ?? "heading"}-${index}`}
                        type="button"
                        disabled={!heading.anchor}
                        onClick={() => heading.anchor && handleJump(heading.anchor)}
                        className={cn(
                          "w-full rounded-xl px-3.5 py-2.5 text-left text-[14.5px] leading-5 transition-colors disabled:opacity-45",
                          heading.indentLevel >= 2 ? "pl-7" : "",
                          heading.indentLevel >= 3 ? "pl-10" : "",
                          isActive
                            ? "bg-[#f2f7fd] font-medium text-[#1690f0]"
                            : "text-[#3f3f46] hover:bg-[#f7f8fa] hover:text-[#18181b]",
                        )}
                      >
                        {heading.text}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
