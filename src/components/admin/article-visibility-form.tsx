"use client";

import { useFormStatus } from "react-dom";
import { Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { setArticleVisibilityAction } from "@/actions/admin";
import { Button } from "@/components/ui/button";

function VisibilitySubmit({ isPublic, title }: { isPublic: boolean; title: string }) {
  const { pending } = useFormStatus();
  const actionLabel = `将《${title}》设为${isPublic ? "仅会员" : "公开"}`;
  return (
    <Button
      type="submit"
      size="sm"
      variant="outline"
      disabled={pending}
      aria-label={actionLabel}
      className={
        isPublic
          ? "h-8 whitespace-nowrap rounded-full border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#525866] shadow-none transition-colors hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
          : "h-8 whitespace-nowrap rounded-full border-transparent bg-[#18181b] px-3 text-xs font-medium text-white shadow-none transition-colors hover:bg-[#27272a] hover:text-white"
      }
    >
      {pending ? (
        <Loader2 className="size-3 animate-spin" />
      ) : isPublic ? (
        <LockKeyhole className="size-3" />
      ) : (
        <ShieldCheck className="size-3" />
      )}
      {pending ? "保存中…" : isPublic ? "设为仅会员" : "设为公开"}
    </Button>
  );
}

export function ArticleVisibilityForm({
  articleId,
  title,
  isPublic,
}: {
  articleId: string;
  title: string;
  isPublic: boolean;
}) {
  return (
    <form action={setArticleVisibilityAction}>
      <input type="hidden" name="articleId" value={articleId} />
      <input type="hidden" name="isPublic" value={String(!isPublic)} />
      <VisibilitySubmit isPublic={isPublic} title={title} />
    </form>
  );
}
