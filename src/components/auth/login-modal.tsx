"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { requestCodeAction, verifyCodeAction, type LoginState } from "@/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskPhone } from "@/lib/auth/phone";
import { DEFAULT_SITE_SETTINGS, getSiteBadgeChar } from "@/lib/site";
import { cn } from "@/lib/utils";

const initialState: LoginState = {};
const RESEND_SECONDS = 60;
const OTP_SLOTS = [0, 1, 2, 3, 4, 5] as const;

function cleanLoginQueryParams() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.get("login") !== "1" && !url.searchParams.has("next")) return;
  url.searchParams.delete("login");
  url.searchParams.delete("next");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function LoginModal({
  open,
  next,
  siteName = DEFAULT_SITE_SETTINGS.siteName,
  onOpenChange,
}: {
  open: boolean;
  next: string;
  siteName?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [requestState, requestFormAction, requestPending] = useActionState(
    async (previousState: LoginState, formData: FormData) => {
      const result = await requestCodeAction(previousState, formData);
      if (result.ok) {
        setStep("code");
        setCooldown(RESEND_SECONDS);
      }
      return result;
    },
    initialState,
  );
  const [verifyState, verifyFormAction, verifyPending] = useActionState(verifyCodeAction, initialState);

  useEffect(() => {
    if (!verifyState.ok) return;
    router.replace(verifyState.next || next);
    router.refresh();
  }, [next, router, verifyState.next, verifyState.ok]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((current) => (current <= 1 ? 0 : current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const maskedPhone = maskPhone(phone);
  const phoneReady = phone.length === 11;
  const activeSlot = Math.min(code.length, OTP_SLOTS.length - 1);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      onOpenChange?.(true);
      return;
    }
    cleanLoginQueryParams();
    onOpenChange?.(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[396px] gap-0 overflow-hidden rounded-[22px] border border-[#e6e8ec]/90 bg-white p-0 shadow-[0_24px_64px_rgba(15,23,42,0.12),0_2px_10px_rgba(15,23,42,0.05)] sm:max-w-[396px]">
        <div className="relative overflow-hidden px-6 pb-5 pt-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_95%_at_12%_0%,#f2f5fb_0%,transparent_60%),radial-gradient(95%_90%_at_92%_10%,#f8f2ea_0%,transparent_58%),linear-gradient(180deg,#fafbfc_0%,#ffffff_100%)]"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
          >
            <path
              d="M0 98 C 90 76, 170 108, 265 86 C 328 72, 368 84, 400 76 L 400 120 L 0 120 Z"
              fill="#ffffff"
            />
          </svg>

          <DialogHeader className="relative z-10 gap-4 text-left">
            <div className="flex items-center justify-between pr-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#e6e8ec]/90 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-[#525866] backdrop-blur-sm">
                <span className="grid size-4 place-items-center rounded-full bg-[#18181b] text-[10px] font-semibold text-white">
                  {getSiteBadgeChar(siteName)}
                </span>
                <span className="max-w-[160px] truncate">{siteName}</span>
              </div>

              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span
                  className={cn(
                    "h-[3px] rounded-full transition-all duration-200",
                    step === "phone" ? "w-5 bg-[#18181b]" : "w-2 bg-[#b8bec8]",
                  )}
                />
                <span
                  className={cn(
                    "h-[3px] rounded-full transition-all duration-200",
                    step === "code" ? "w-5 bg-[#18181b]" : "w-2 bg-[#e4e7ec]",
                  )}
                />
              </div>
            </div>

            <DialogTitle className="text-[20px] font-semibold tracking-tight text-[#18181b]">
              {step === "phone" ? `登录${siteName}` : "输入验证码"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {step === "phone" ? "登录" : "输入验证码"}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="px-6 pb-6 pt-2">
          {step === "phone" ? (
            <form action={requestFormAction} className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="modal-phone" className="text-xs font-medium text-[#68707a]">
                  手机号
                </Label>
                <div className="flex h-12 items-center overflow-hidden rounded-xl border border-[#e2e5ea] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition-[border-color,box-shadow] duration-150 hover:border-[#cfd4dc] focus-within:border-[#8b929e] focus-within:shadow-[0_0_0_3px_rgba(24,24,27,0.06)] focus-within:hover:border-[#8b929e]">
                  <span className="flex h-full w-14 shrink-0 items-center justify-center border-r border-[#eceef2] text-xs font-medium text-[#68707a] tabular-nums">
                    +86
                  </span>
                  <Input
                    id="modal-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="请输入手机号"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
                    className="login-phone-input h-full min-w-0 rounded-none border-0 bg-transparent px-3.5 text-[15px] font-medium tracking-[0.04em] text-[#18181b] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9ca3af] tabular-nums shadow-none outline-none focus:outline-none focus-visible:border-transparent focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    autoFocus
                    required
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mr-3 grid size-5 shrink-0 place-items-center rounded-full bg-[#18181b] text-white transition-[opacity,transform] duration-150",
                      phoneReady ? "scale-100 opacity-100" : "scale-75 opacity-0",
                    )}
                  >
                    <Check size={11} strokeWidth={2.5} />
                  </span>
                </div>
              </div>

              {requestState.error ? (
                <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs leading-5">{requestState.error}</AlertDescription>
                </Alert>
              ) : null}

              <Button
                type="submit"
                disabled={requestPending}
                className="group h-11 rounded-full bg-[#18181b] text-[13.5px] font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.99]"
              >
                {requestPending ? <Loader2 className="size-4 animate-spin" /> : null}
                {requestPending ? "正在发送…" : "获取验证码"}
                {!requestPending ? (
                  <ArrowRight
                    size={15}
                    className="transition-transform duration-150 group-hover:translate-x-0.5"
                  />
                ) : null}
              </Button>
            </form>
          ) : (
            <div className="grid gap-4">
              <div className="flex items-center justify-between rounded-full border border-[#eceef2] bg-[#f7f8fa] py-1.5 pl-3.5 pr-2 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#18181b] tabular-nums">
                  <Smartphone size={13} className="text-[#71717a]" aria-hidden="true" />
                  {maskedPhone}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 rounded-full px-2.5 text-xs font-medium text-[#525866] hover:bg-white hover:text-[#18181b]"
                  onClick={() => {
                    setStep("phone");
                    setCode("");
                  }}
                >
                  <ArrowLeft size={12} aria-hidden="true" />
                  更换手机号
                </Button>
              </div>

              <form action={verifyFormAction} className="grid gap-4">
                <input type="hidden" name="phone" value={phone} />
                <input type="hidden" name="next" value={next} />

                <div className="grid gap-2.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="modal-code" className="text-xs font-medium text-[#68707a]">
                      6 位验证码
                    </Label>
                    {cooldown > 0 ? (
                      <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
                        {cooldown}s
                      </span>
                    ) : null}
                  </div>

                  <div className="relative">
                    <input
                      id="modal-code"
                      name="code"
                      className="peer absolute inset-0 z-10 h-12 w-full cursor-text border-0 bg-transparent text-transparent caret-transparent shadow-none outline-none selection:bg-transparent focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      maxLength={6}
                      autoFocus
                      required
                    />
                    <div
                      className="grid grid-cols-6 gap-2 peer-focus:[&_[data-active='true']]:border-[#8b929e] peer-focus:[&_[data-active='true']]:bg-white peer-focus:[&_[data-active='true']]:shadow-[0_0_0_3px_rgba(24,24,27,0.06)] peer-focus:[&_[data-caret='true']]:opacity-100"
                      aria-hidden="true"
                    >
                      {OTP_SLOTS.map((slot) => {
                        const digit = code[slot] ?? "";
                        const isActiveSlot = slot === activeSlot;
                        return (
                          <div
                            key={slot}
                            data-active={isActiveSlot ? "true" : undefined}
                            className={cn(
                              "relative grid h-12 place-items-center rounded-xl border font-mono text-[17px] font-semibold transition-[border-color,background-color,box-shadow,color] duration-150 tabular-nums",
                              digit
                                ? "border-[#cfd4dc] bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                                : "border-[#e6e8ec] bg-[#f6f7f9] text-[#9ca3af]",
                            )}
                          >
                            {digit || (
                              isActiveSlot ? (
                                <span
                                  data-caret="true"
                                  className="h-4 w-[1.5px] animate-pulse rounded-full bg-[#18181b] opacity-0 transition-opacity"
                                />
                              ) : null
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {requestState.demoCode ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#eceef2] bg-[#f7f8fa] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-medium text-[#68707a]">演示验证码</span>
                      <strong className="font-mono text-[15px] font-semibold tracking-[0.18em] text-[#18181b] tabular-nums">
                        {requestState.demoCode}
                      </strong>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCode(requestState.demoCode ?? "")}
                      className="h-7 shrink-0 gap-1 rounded-full border border-[#e2e5ea] bg-white px-3 text-xs font-medium text-[#18181b] hover:bg-[#f2f3f5]"
                    >
                      {code === requestState.demoCode ? <Check size={12} /> : null}
                      {code === requestState.demoCode ? "已填入" : "填入"}
                    </Button>
                  </div>
                ) : null}

                {requestState.error ? (
                  <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs leading-5">{requestState.error}</AlertDescription>
                  </Alert>
                ) : null}

                {verifyState.error ? (
                  <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs leading-5">{verifyState.error}</AlertDescription>
                  </Alert>
                ) : null}

                <Button
                  type="submit"
                  disabled={verifyPending}
                  className="group h-11 rounded-full bg-[#18181b] text-[13.5px] font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.99]"
                >
                  {verifyPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  {verifyPending ? "正在验证…" : "登录并继续"}
                  {!verifyPending ? (
                    <ArrowRight
                      size={15}
                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                    />
                  ) : null}
                </Button>
              </form>

              {cooldown === 0 ? (
                <form action={requestFormAction} className="flex justify-center">
                  <input type="hidden" name="phone" value={phone} />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    disabled={requestPending}
                    className="h-8 gap-1.5 rounded-full text-xs text-[#71717a] hover:bg-[#f4f5f7] hover:text-[#18181b]"
                  >
                    <RefreshCw size={12} className={requestPending ? "animate-spin" : undefined} />
                    {requestPending ? "正在重发…" : "重新获取"}
                  </Button>
                </form>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
