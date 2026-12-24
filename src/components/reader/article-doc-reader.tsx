"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DocsToc } from "./docs-toc";
import { FeishuDoc, type DirectoryEntry, type DocControls, type FeishuConfig } from "./feishu-doc";
import { OUTLINE_CHANGE_EVENT, OUTLINE_JUMP_EVENT } from "./mobile-dock";
import { PhoneWatermark } from "./phone-watermark";

export function ArticleDocReader({
  articleSlug,
  phone,
  initialConfig,
}: {
  articleSlug: string;
  phone?: string;
  initialConfig?: FeishuConfig;
}) {
  const controlsRef = useRef<{ articleSlug: string; controls: DocControls } | null>(null);
  const [directory, setDirectory] = useState<{
    articleSlug: string;
    entries: DirectoryEntry[];
    activeAnchor: string | null;
  }>({
    articleSlug,
    entries: [],
    activeAnchor: null,
  });

  const headings = useMemo(
    () => (directory.articleSlug === articleSlug ? directory.entries : []),
    [articleSlug, directory.articleSlug, directory.entries],
  );
  const activeAnchor = directory.articleSlug === articleSlug ? directory.activeAnchor : null;

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(OUTLINE_CHANGE_EVENT, {
        detail: { articleSlug, headings, activeAnchor },
      }),
    );
  }, [activeAnchor, articleSlug, headings]);

  const handleDirectoryChange = useCallback(
    (entries: DirectoryEntry[]) => {
      setDirectory((previous) => ({
        articleSlug,
        entries,
        activeAnchor:
          previous.articleSlug === articleSlug
            ? previous.activeAnchor
            : (entries.find((item) => item.anchor)?.anchor ?? null),
      }));
    },
    [articleSlug],
  );

  const handleActiveAnchorChange = useCallback(
    (anchor: string | null) => {
      setDirectory((previous) => ({
        articleSlug,
        entries: previous.articleSlug === articleSlug ? previous.entries : [],
        activeAnchor: anchor,
      }));
    },
    [articleSlug],
  );

  const handleReady = useCallback(
    (controls: DocControls) => {
      controlsRef.current = { articleSlug, controls };
    },
    [articleSlug],
  );

  const handleJump = useCallback(
    (anchor: string) => {
      const current = controlsRef.current;
      if (current?.articleSlug === articleSlug) {
        current.controls.jumpToAnchor(anchor);
      }
      handleActiveAnchorChange(anchor);
    },
    [articleSlug, handleActiveAnchorChange],
  );

  useEffect(() => {
    const handleExternalJump = (event: Event) => {
      const detail = (event as CustomEvent<{ articleSlug?: string; anchor?: string }>).detail;
      if (!detail?.anchor || detail.articleSlug !== articleSlug) return;
      const current = controlsRef.current;
      if (current?.articleSlug === articleSlug) {
        current.controls.jumpToAnchor(detail.anchor);
      }
    };

    window.addEventListener(OUTLINE_JUMP_EVENT, handleExternalJump);
    return () => {
      window.removeEventListener(OUTLINE_JUMP_EVENT, handleExternalJump);
      window.dispatchEvent(
        new CustomEvent(OUTLINE_CHANGE_EVENT, {
          detail: { articleSlug, headings: [], activeAnchor: null },
        }),
      );
    };
  }, [articleSlug]);

  return (
    <div className="grid min-w-0 gap-10 min-[1280px]:grid-cols-[minmax(0,1fr)_200px]">
      <div className="relative isolate z-0 min-w-0">
        <FeishuDoc
          key={articleSlug}
          articleSlug={articleSlug}
          initialConfig={initialConfig}
          onDirectoryChange={handleDirectoryChange}
          onActiveAnchorChange={handleActiveAnchorChange}
          onReady={handleReady}
        />
        {phone ? (
          <div className="pointer-events-none absolute inset-0 z-[4] select-none overflow-hidden mix-blend-multiply" aria-hidden="true">
            <PhoneWatermark phone={phone} />
          </div>
        ) : null}
      </div>
      <div className="hidden min-[1280px]:block">
        <DocsToc
          key={articleSlug}
          headings={headings}
          activeAnchor={activeAnchor}
          onJump={handleJump}
        />
      </div>
    </div>
  );
}
