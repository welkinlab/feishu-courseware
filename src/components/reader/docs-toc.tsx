"use client";

import { useState } from "react";
import type { DirectoryEntry } from "./feishu-doc";
import { cn } from "@/lib/utils";

const indentClasses = ["pl-3", "pl-5", "pl-7", "pl-9"];

export function DocsToc({
  headings,
  onJump,
}: {
  headings: DirectoryEntry[];
  onJump: (anchor: string) => void;
}) {
  const [selectedAnchor, setSelectedAnchor] = useState<string | null>(null);

  if (headings.length === 0) return null;

  const firstAnchor = headings.find((heading) => heading.anchor)?.anchor ?? null;
  const activeAnchor = selectedAnchor ?? firstAnchor;

  return (
    <aside
      className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] self-start overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#e2e5ea_transparent] min-[1280px]:block"
      aria-label="本文目录"
    >
      <div className="mb-3 text-[12px] font-semibold tracking-tight text-[#18181b]">
        本文目录
      </div>
      <nav className="grid border-l border-[#eceef2]">
        {headings.map((heading, index) => {
          const isActive = Boolean(heading.anchor && activeAnchor === heading.anchor);
          return (
            <button
              key={`${heading.anchor ?? "heading"}-${index}`}
              type="button"
              className={cn(
                "w-full py-1.5 pr-2 text-left text-[13px] leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                indentClasses[Math.min(Math.max(heading.indentLevel, 1), 4) - 1],
                isActive
                  ? "-ml-px border-l-2 border-[#3b82f6] font-medium text-[#2563eb]"
                  : "font-normal text-[#7b838e] hover:text-[#18181b]",
              )}
              disabled={!heading.anchor}
              onClick={() => {
                if (!heading.anchor) return;
                setSelectedAnchor(heading.anchor);
                onJump(heading.anchor);
              }}
              title={heading.text}
            >
              <span className="line-clamp-2">{heading.text}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
