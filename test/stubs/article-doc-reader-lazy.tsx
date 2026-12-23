import { ArticleDocReader } from "./article-doc-reader";

export function ArticleDocReaderLazy(props: {
  articleSlug: string;
  phone?: string;
}) {
  return <ArticleDocReader {...props} />;
}
