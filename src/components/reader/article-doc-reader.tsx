"use client";

import { useCallback, useRef, useState } from "react";
import { DocsToc } from "./docs-toc";
import { FeishuDoc, type DirectoryEntry, type DocControls } from "./feishu-doc";
import { PhoneWatermark } from "./phone-watermark";

export function ArticleDocReader({
  articleSlug,
  phone,
}: {
  articleSlug: string;
  phone?: string;
}) {
  const controlsRef = useRef<{ articleSlug: string; controls: DocControls } | null>(null);
  const [directory, setDirectory] = useState<{ articleSlug: string; entries: DirectoryEntry[] }>({
    articleSlug,
    entries: [],
  });
  const headings = directory.articleSlug === articleSlug ? directory.entries : [];

  const handleDirectoryChange = useCallback((entries: DirectoryEntry[]) => {
    setDirectory({ articleSlug, entries });
  }, [articleSlug]);

  const handleReady = useCallback((controls: DocControls) => {
    controlsRef.current = { articleSlug, controls };
  }, [articleSlug]);

  const handleJump = useCallback((anchor: string) => {
    const current = controlsRef.current;
    if (current?.articleSlug === articleSlug) {
      current.controls.jumpToAnchor(anchor);
    }
  }, [articleSlug]);

  return (
    <div className="grid min-w-0 gap-8 min-[1280px]:grid-cols-[minmax(0,1fr)_clamp(216px,18vw,256px)]">
      <div className="relative isolate z-0 min-w-0">
        <FeishuDoc
          key={articleSlug}
          articleSlug={articleSlug}
          onDirectoryChange={handleDirectoryChange}
          onReady={handleReady}
        />
        {phone ? (
          <div className="pointer-events-none absolute inset-0 z-[4] select-none overflow-hidden mix-blend-multiply" aria-hidden="true">
            <PhoneWatermark phone={phone} />
          </div>
        ) : null}
      </div>
      <div className="hidden min-[1280px]:block">
        <DocsToc key={articleSlug} headings={headings} onJump={handleJump} />
      </div>
    </div>
  );
}
