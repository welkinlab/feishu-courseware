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
    <span data-testid={`visibility-${articleId}`}>
      {`${title}:${String(isPublic)}`}
    </span>
  );
}
