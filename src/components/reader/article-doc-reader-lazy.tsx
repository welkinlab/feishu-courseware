"use client";

import dynamic from "next/dynamic";

const ArticleDocReader = dynamic(
  () => import("./article-doc-reader").then((module) => module.ArticleDocReader),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[500px] w-full animate-pulse rounded-xl bg-muted" aria-hidden="true" />
    ),
  },
);

/** 只有可阅读文章才挂载，避免锁定页加载飞书正文组件。 */
export function ArticleDocReaderLazy(props: {
  articleSlug: string;
  phone?: string;
}) {
  return <ArticleDocReader {...props} />;
}
