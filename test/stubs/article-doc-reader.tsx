export function ArticleDocReader({
  articleSlug,
  phone,
}: {
  articleSlug: string;
  phone?: string;
}) {
  return <div data-testid="doc-reader">{`${articleSlug}:${phone ?? "anon"}`}</div>;
}
