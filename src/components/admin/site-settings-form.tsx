"use client";

import { useActionState } from "react";
import { Check, Loader2 } from "lucide-react";
import { updateSiteSettingsAction, type SiteSettingsActionState } from "@/actions/admin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SITE_NAME_MAX_LENGTH,
  SITE_SUBTITLE_MAX_LENGTH,
  type SiteSettings,
} from "@/lib/site";

const initialState: SiteSettingsActionState = {};

export function SiteSettingsForm({ initialSettings }: { initialSettings: SiteSettings }) {
  const [state, action, pending] = useActionState(updateSiteSettingsAction, initialState);

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(220px,1.2fr)_minmax(180px,1fr)_auto] sm:items-end">
        <div className="grid gap-2">
          <Label htmlFor="site-name">站点名称</Label>
          <Input
            id="site-name"
            name="siteName"
            type="text"
            defaultValue={initialSettings.siteName}
            placeholder="请输入站点名称"
            maxLength={SITE_NAME_MAX_LENGTH}
            className="h-11 rounded-xl border-[#d5d9de] bg-white"
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="site-subtitle">副标题</Label>
          <Input
            id="site-subtitle"
            name="siteSubtitle"
            type="text"
            defaultValue={initialSettings.siteSubtitle}
            placeholder="选填"
            maxLength={SITE_SUBTITLE_MAX_LENGTH}
            className="h-11 rounded-xl border-[#d5d9de] bg-white"
          />
        </div>
        <Button type="submit" disabled={pending} className="h-11 rounded-xl px-5">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {pending ? "保存中…" : "保存设置"}
        </Button>
      </div>
      {state.error ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      {state.success ? (
        <Alert variant="success">
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  );
}
