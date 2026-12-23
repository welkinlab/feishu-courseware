"use client";

import { useTransition } from "react";
import { Globe, Loader2, LockKeyhole } from "lucide-react";
import { setArticleVisibilityAction } from "@/actions/admin";
import { showAdminToast } from "@/components/admin/admin-toast";
import { cn } from "@/lib/utils";

/**
 * 直觉式二选一分段开关：[ 公开 | 仅会员 ]。
 * 当前生效状态高亮，点另一侧立即切换并给出底部反馈，无需对照阅读两套文案。
 */
export function ArticleVisibilityForm({
  articleId,
  title,
  isPublic,
}: {
  articleId: string;
  title: string;
  isPublic: boolean;
}) {
  const [pending, startTransition] = useTransition();

  const handleToggle = (nextPublic: boolean) => {
    if (pending || nextPublic === isPublic) return;
    const data = new FormData();
    data.set("articleId", articleId);
    data.set("isPublic", String(nextPublic));
    startTransition(async () => {
      await setArticleVisibilityAction(data);
      showAdminToast(nextPublic ? `《${title}》已设为公开` : `《${title}》已设为仅会员`);
    });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        handleToggle(!isPublic);
      }}
      className="inline-flex items-center gap-0.5 rounded-full bg-[#f0f1f4]/90 p-1"
      role="group"
      aria-label={`设置《${title}》访问权限`}
    >
      <input type="hidden" name="articleId" value={articleId} />
      <input type="hidden" name="isPublic" value={String(!isPublic)} />

      <button
        type={isPublic ? "button" : "submit"}
        disabled={pending}
        aria-pressed={isPublic}
        aria-label={isPublic ? `《${title}》当前为公开` : `将《${title}》设为公开`}
        onClick={isPublic ? undefined : undefined}
        className={cn(
          "inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
          isPublic
            ? "cursor-default bg-white text-[#1690f0] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
            : "text-[#68707a] hover:text-[#18181b]",
        )}
      >
        {pending && !isPublic ? (
          <Loader2 size={11} className="animate-spin" aria-hidden="true" />
        ) : (
          <Globe size={11} aria-hidden="true" />
        )}
        <span>公开</span>
      </button>

      <button
        type={isPublic ? "submit" : "button"}
        disabled={pending}
        aria-pressed={!isPublic}
        aria-label={!isPublic ? `《${title}》当前为仅会员` : `将《${title}》设为仅会员`}
        className={cn(
          "inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
          !isPublic
            ? "cursor-default bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
            : "text-[#68707a] hover:text-[#18181b]",
        )}
      >
        {pending && isPublic ? (
          <Loader2 size={11} className="animate-spin" aria-hidden="true" />
        ) : (
          <LockKeyhole size={11} aria-hidden="true" />
        )}
        <span>仅会员</span>
      </button>
    </form>
  );
}
