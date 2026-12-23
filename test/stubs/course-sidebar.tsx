export function CourseSidebar({
  articles,
  user,
}: {
  articles: Array<{ id: string }>;
  selectedId?: string;
  user: { phone: string; role: "ADMIN" | "READER" } | null;
}) {
  return (
    <aside data-testid="sidebar">
      {`${articles.length}:${user?.phone ?? "anon"}`}
    </aside>
  );
}

export function CourseMenu() {
  return <div data-testid="menu" />;
}
