import type { SiteSettings } from "@/lib/site";

export function ArticleDocReader({
  articleSlug,
  phone,
  initialConfig,
}: {
  articleSlug: string;
  phone?: string;
  initialConfig?: { url: string; docUrl: string; [key: string]: unknown };
}) {
  return (
    <div
      data-testid="doc-reader"
      data-initial-config={
        initialConfig ? `${initialConfig.url}|${initialConfig.docUrl}` : undefined
      }
    >{`${articleSlug}:${phone ?? "anon"}`}</div>
  );
}

export function ArticleDocReaderLazy(props: {
  articleSlug: string;
  phone?: string;
  initialConfig?: { url: string; docUrl: string; [key: string]: unknown };
}) {
  return <ArticleDocReader {...props} />;
}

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

export function LoginModal({
  open,
  next,
  returnTo,
}: {
  open: boolean;
  next: string;
  returnTo: string;
}) {
  return (
    <div data-testid="login-modal">
      {`${String(open)}:${next}:${returnTo}`}
    </div>
  );
}

export function LoginModalLazy(props: {
  open: boolean;
  next: string;
  returnTo: string;
  siteName?: string;
}) {
  return <LoginModal {...props} />;
}

export function LogoutButton() {
  return <button type="button" data-testid="logout">退出</button>;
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
    <span data-testid={`visibility-${articleId}`}>
      {`${title}:${String(isPublic)}`}
    </span>
  );
}

export function SiteSettingsForm({ initialSettings }: { initialSettings: SiteSettings }) {
  return (
    <div data-testid="site-settings-form">
      {initialSettings.siteName}:{initialSettings.siteSubtitle}
    </div>
  );
}

export function AddPhoneForm() {
  return <div data-testid="add-phone-form" />;
}

export function EditWhitelistUserDialog({
  user,
}: {
  user: { id: string; phone: string };
  isSelf?: boolean;
  isInitialAdmin?: boolean;
  canManageAdmins?: boolean;
  isExpired?: boolean;
}) {
  return <div data-testid={`edit-${user.id}`}>编辑</div>;
}

export function TogglePhoneForm({
  id,
  disabled,
}: {
  id: string;
  phone?: string;
  disabled: boolean;
  role?: "ADMIN" | "READER";
}) {
  return <div data-testid={`toggle-${id}`}>{String(disabled)}</div>;
}
