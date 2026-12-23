"use client";

import { useState } from "react";
import { List } from "lucide-react";
import type { DirectoryEntry } from "./feishu-doc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const indentClasses = ["pl-3", "pl-6", "pl-9", "pl-12"];

export function DocsToc({
  headings,
  onJump,
}: {
  headings: DirectoryEntry[];
  onJump: (anchor: string) => void;
}) {
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);

  if (headings.length === 0) return null;

  return (
    <aside
      className="sticky top-6 hidden max-h-[calc(100dvh-6rem)] self-start overflow-y-auto pl-2 pr-1 [scrollbar-width:thin] [scrollbar-color:#d5d9de_transparent] min-[1280px]:block"
      aria-label="本文目录"
    >
      <div className="mb-3 flex items-center gap-1.5 pl-3 text-[11px] font-semibold tracking-[0.08em] text-[#8a9099]">
        <List size={12} className="shrink-0" aria-hidden="true" />
        <span>章节导航</span>
      </div>
      <nav className="grid gap-0.5 border-l border-[#eceef2]">
        {headings.map((heading, index) => {
          const isActive = Boolean(heading.anchor && activeAnchor === heading.anchor);
          return (
            <Button
              key={`${heading.anchor ?? "heading"}-${index}`}
              type="button"
              variant="ghost"
              size="sm"
              className={cn(
                "h-auto min-h-8 w-full justify-start whitespace-normal rounded-none rounded-r-md py-1.5 pr-2.5 text-left text-[13px] leading-5 transition-colors",
                indentClasses[Math.min(Math.max(heading.indentLevel, 1), 4) - 1],
                isActive
                  ? "-ml-px border-l-2 border-[#2563eb] bg-[#f4f8ff] font-medium text-[#1d4ed8] hover:bg-[#edf4ff] hover:text-[#1d4ed8]"
                  : "font-normal text-[#5f6670] hover:bg-[#f6f7f9] hover:text-[#17191c]",
              )}
              disabled={!heading.anchor}
              onClick={() => {
                if (!heading.anchor) return;
                setActiveAnchor(heading.anchor);
                onJump(heading.anchor);
              }}
              title={heading.text}
            >
              {heading.text}
            </Button>
          );
        })}
      </nav>
    </aside>
  );
}
