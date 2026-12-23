"use client";

import { useState } from "react";
import type { DirectoryEntry } from "./feishu-doc";
import { cn } from "@/lib/utils";

const indentClasses = ["pl-3", "pl-5", "pl-7", "pl-9"];

export function DocsToc({
  headings,
  activeAnchor: controlledActiveAnchor,
  onJump,
}: {
  headings: DirectoryEntry[];
  activeAnchor?: string | null;
  onJump: (anchor: string) => void;
}) {
  const [selectedAnchor, setSelectedAnchor] = useState<string | null>(null);

  if (headings.length === 0) return null;

  const firstAnchor = headings.find((heading) => heading.anchor)?.anchor ?? null;
  const activeAnchor =
    controlledActiveAnchor !== undefined
      ? (controlledActiveAnchor ?? firstAnchor)
      : (selectedAnchor ?? firstAnchor);

  return (
    <aside
      className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] self-start overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#e2e5ea_transparent] min-[1280px]:block"
      aria-label="本文目录"
    >
      <div className="mb-3 text-[12px] font-semibold tracking-tight text-[#18181b]">
        本文目录
      </div>
      <nav className="grid min-w-0 border-l border-[#eceef2]">
        {headings.map((heading, index) => {
          const isActive = Boolean(heading.anchor && activeAnchor === heading.anchor);
          return (
            <button
              key={`${heading.anchor ?? "heading"}-${index}`}
              type="button"
              aria-current={isActive ? "location" : undefined}
              className={cn(
                "w-full min-w-0 py-1.5 pr-2 text-left text-[12.5px] leading-[1.45] transition-[color,border-color] duration-150 disabled:cursor-not-allowed disabled:opacity-45",
                indentClasses[Math.min(Math.max(heading.indentLevel, 1), 4) - 1],
                isActive
                  ? "-ml-px border-l border-[#16a0ff] font-medium text-[#1690f0]"
                  : "font-normal text-[#78808c] hover:text-[#18181b]",
              )}
              disabled={!heading.anchor}
              onClick={() => {
                if (!heading.anchor) return;
                setSelectedAnchor(heading.anchor);
                onJump(heading.anchor);
              }}
              title={heading.text}
            >
              <span className="block truncate">{heading.text}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
