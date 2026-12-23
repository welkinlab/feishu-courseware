"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FALLBACK_NAV_THRESHOLD = 160;
const SCROLL_TOP_THRESHOLD = 420;
const NAV_ENTER_MS = 320;
const NAV_EXIT_MS = 120;

type NavState = "hero" | "entering" | "floating" | "exiting";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function shouldFloatHeader() {
  if (window.scrollY <= 0) return false;
  const banner = document.querySelector<HTMLElement>("[data-reader-banner]");
  if (banner) {
    const bannerRect = banner.getBoundingClientRect();
    if (bannerRect.height > 0) {
      return bannerRect.bottom <= 0;
    }
  }
  return window.scrollY > FALLBACK_NAV_THRESHOLD;
}

function applyNavState(header: HTMLElement | null, state: NavState) {
  if (!header) return;
  header.setAttribute("data-nav-state", state);
  if (state === "hero") {
    header.removeAttribute("data-scrolled");
  } else {
    header.setAttribute("data-scrolled", "true");
  }
}

export function ReaderScrollChrome({ articleKey }: { articleKey?: string }) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-reader-header]");
    applyNavState(header, "hero");
    window.scrollTo?.({ top: 0, behavior: "instant" as ScrollBehavior });

    let frame = 0;
    let enterTimer = 0;
    let exitTimer = 0;
    let currentState: NavState = "hero";

    const clearTimers = () => {
      if (enterTimer) {
        window.clearTimeout(enterTimer);
        enterTimer = 0;
      }
      if (exitTimer) {
        window.clearTimeout(exitTimer);
        exitTimer = 0;
      }
    };

    const setState = (next: NavState) => {
      currentState = next;
      applyNavState(header, next);
    };

    const enterFloating = () => {
      clearTimers();
      if (prefersReducedMotion()) {
        setState("floating");
        return;
      }
      setState("entering");
      enterTimer = window.setTimeout(() => {
        enterTimer = 0;
        setState("floating");
      }, NAV_ENTER_MS);
    };

    const exitFloating = () => {
      if (enterTimer) {
        window.clearTimeout(enterTimer);
        enterTimer = 0;
      }
      if (prefersReducedMotion()) {
        setState("hero");
        return;
      }
      setState("exiting");
      exitTimer = window.setTimeout(() => {
        exitTimer = 0;
        setState("hero");
      }, NAV_EXIT_MS);
    };

    const sync = () => {
      frame = 0;
      setShowTop(window.scrollY > SCROLL_TOP_THRESHOLD);

      const wantFloating = shouldFloatHeader();
      if (wantFloating) {
        if (currentState === "exiting") {
          clearTimers();
          setState("floating");
        } else if (currentState === "hero") {
          enterFloating();
        }
      } else if (currentState === "entering" || currentState === "floating") {
        exitFloating();
      }
    };

    const scheduleSync = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };

    scheduleSync();
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });

    const banner = document.querySelector<HTMLElement>("[data-reader-banner]");
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleSync) : null;
    if (banner) observer?.observe(banner);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      clearTimers();
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      observer?.disconnect();
      applyNavState(header, "hero");
    };
  }, [articleKey]);

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="回到顶部"
      onClick={handleScrollTop}
      className={cn(
        "fixed bottom-8 right-8 z-20 hidden size-9 rounded-full border-black/[0.06] bg-white/95 text-[#71717a] shadow-[0_6px_20px_rgba(15,23,42,0.08)] backdrop-blur-sm transition-all duration-200 hover:border-[#cfd4dc] hover:bg-white hover:text-[#18181b] xl:inline-flex",
        showTop
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0",
      )}
    >
      <ArrowUp size={15} />
    </Button>
  );
}
