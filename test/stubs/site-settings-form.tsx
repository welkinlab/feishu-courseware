import type { SiteSettings } from "@/lib/site";

export function SiteSettingsForm({ initialSettings }: { initialSettings: SiteSettings }) {
  return (
    <div data-testid="site-settings-form">
      {initialSettings.siteName}:{initialSettings.siteSubtitle}
    </div>
  );
}
