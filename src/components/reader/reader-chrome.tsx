"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SCROLL_TOP_THRESHOLD = 420;

function readScrollState(scroller: HTMLElement) {
  const maxScroll = scroller.scrollHeight - scroller.clientHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / maxScroll)) : 0;
  return {
    progress,
    showTop: scroller.scrollTop > SCROLL_TOP_THRESHOLD,
  };
}

export function ReaderScrollChrome({ articleKey }: { articleKey?: string }) {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>("[data-reader-scroll]");
    if (!scroller) return;

    scroller.scrollTop = 0;

    let frame = 0;
    const sync = () => {
      frame = 0;
      const next = readScrollState(scroller);
      setProgress(next.progress);
      setShowTop(next.showTop);
    };

    const scheduleSync = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };

    scheduleSync();
    scroller.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleSync) : null;
    observer?.observe(scroller);
    if (scroller.firstElementChild) {
      observer?.observe(scroller.firstElementChild);
    }

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      observer?.disconnect();
    };
  }, [articleKey]);

  const handleScrollTop = () => {
    const scroller = document.querySelector<HTMLElement>("[data-reader-scroll]");
    scroller?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 top-14 z-30 h-[2px] bg-transparent xl:left-[280px]"
        aria-hidden="true"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] transition-transform duration-150 ease-out"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="回到顶部"
        onClick={handleScrollTop}
        className={cn(
          "fixed bottom-6 right-6 z-20 size-10 rounded-full border-[#dfe3ea] bg-white/95 text-[#4b5157] shadow-[0_6px_20px_rgba(15,23,42,0.08)] backdrop-blur-sm transition-all duration-200 hover:border-[#b9c3d1] hover:bg-white hover:text-[#1d4ed8] sm:bottom-8 sm:right-8",
          showTop
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <ArrowUp size={16} />
      </Button>
    </>
  );
}
