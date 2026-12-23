"use client";

import { useActionState, useState } from "react";
import { Check, Loader2, Pencil, RotateCcw } from "lucide-react";
import { updateSiteSettingsAction, type SiteSettingsActionState } from "@/actions/admin";
import { showAdminToast } from "@/components/admin/admin-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SITE_NAME_MAX_LENGTH,
  SITE_SUBTITLE_MAX_LENGTH,
  type SiteSettings,
} from "@/lib/site";

const initialState: SiteSettingsActionState = {};

export function SiteSettingsForm({ initialSettings }: { initialSettings: SiteSettings }) {
  const [open, setOpen] = useState(false);
  const [siteName, setSiteName] = useState(initialSettings.siteName);
  const [siteSubtitle, setSiteSubtitle] = useState(initialSettings.siteSubtitle);
  const [savedValues, setSavedValues] = useState(initialSettings);
  const [formKey, setFormKey] = useState(0);

  const [state, action, pending] = useActionState(
    async (previousState: SiteSettingsActionState, formData: FormData) => {
      const result = await updateSiteSettingsAction(previousState, formData);
      if (result.success) {
        setSavedValues({
          siteName: String(formData.get("siteName") ?? "").trim(),
          siteSubtitle: String(formData.get("siteSubtitle") ?? "").trim(),
        });
        setOpen(false);
        showAdminToast("站点信息已保存");
      }
      return result;
    },
    initialState,
  );

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setSiteName(savedValues.siteName);
      setSiteSubtitle(savedValues.siteSubtitle);
      setFormKey((value) => value + 1);
    }
  };

  const isDirty =
    siteName.trim() !== savedValues.siteName ||
    siteSubtitle.trim() !== savedValues.siteSubtitle;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="编辑站点设置"
        onClick={() => handleOpenChange(true)}
        className="h-8 rounded-full border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#3f3f46] shadow-none transition-[background-color,border-color,color,transform] duration-150 hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b] active:scale-[0.98]"
      >
        <Pencil size={12} aria-hidden="true" />
        <span>编辑</span>
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="rounded-2xl border-[#e6e8ec] p-6 shadow-[0_20px_50px_rgba(15,23,42,0.12)] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold tracking-tight text-[#18181b]">
              站点设置
            </DialogTitle>
          </DialogHeader>

          <form key={formKey} action={action} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="site-name" className="text-xs font-medium text-[#68707a]">
                站点名称
              </Label>
              <Input
                id="site-name"
                name="siteName"
                type="text"
                value={siteName}
                onChange={(event) => setSiteName(event.target.value)}
                placeholder="请输入站点名称"
                maxLength={SITE_NAME_MAX_LENGTH}
                className="h-10 rounded-xl border-[#e6e8ec] bg-[#f6f7f9] text-[13.5px] text-[#18181b] shadow-none transition-[border-color,background-color] hover:border-[#d4d8e0] focus-visible:border-[#18181b] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#18181b]/8 focus-visible:ring-offset-0"
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="site-subtitle" className="text-xs font-medium text-[#68707a]">
                副标题
              </Label>
              <Input
                id="site-subtitle"
                name="siteSubtitle"
                type="text"
                value={siteSubtitle}
                onChange={(event) => setSiteSubtitle(event.target.value)}
                placeholder="选填"
                maxLength={SITE_SUBTITLE_MAX_LENGTH}
                className="h-10 rounded-xl border-[#e6e8ec] bg-[#f6f7f9] text-[13.5px] text-[#18181b] shadow-none transition-[border-color,background-color] hover:border-[#d4d8e0] focus-visible:border-[#18181b] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#18181b]/8 focus-visible:ring-offset-0"
              />
            </div>

            {state.error ? (
              <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter className="mt-1 gap-2 sm:gap-2">
              {isDirty ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="恢复默认"
                  onClick={() => {
                    setSiteName(savedValues.siteName);
                    setSiteSubtitle(savedValues.siteSubtitle);
                  }}
                  className="mr-auto h-9 rounded-full px-3 text-xs text-[#71717a] hover:bg-[#f2f3f5] hover:text-[#18181b]"
                >
                  <RotateCcw className="size-3.5" />
                  <span>重置</span>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="h-9 rounded-full border-[#e6e8ec] px-4 text-xs font-medium text-[#525866] shadow-none hover:bg-[#f7f8fa]"
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="h-9 rounded-full bg-[#18181b] px-5 text-xs font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.98]"
              >
                {pending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5" />
                )}
                <span>{pending ? "保存中…" : "保存设置"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
