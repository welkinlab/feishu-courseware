"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Check, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { requestCodeAction, verifyCodeAction, type LoginState } from "@/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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

export function LoginModal({
  open,
  next,
  returnTo,
  siteName = DEFAULT_SITE_SETTINGS.siteName,
}: {
  open: boolean;
  next: string;
  returnTo: string;
  siteName?: string;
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
  const activeSlot = Math.min(code.length, OTP_SLOTS.length - 1);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) router.replace(returnTo); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[408px] gap-0 overflow-hidden rounded-2xl border-[#e4e8f0] bg-white p-0 shadow-[0_24px_64px_rgba(15,23,42,0.18),0_2px_8px_rgba(15,23,42,0.06)] sm:max-w-[408px]">
        <div className="relative border-b border-[#f0f2f6] bg-gradient-to-b from-[#f5f8ff] via-[#fafcff] to-white px-6 pb-5 pt-7">
          <DialogHeader className="gap-3.5 text-left">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] text-[15px] font-semibold text-white shadow-[0_8px_18px_rgba(37,99,235,0.26)]">
                {getSiteBadgeChar(siteName)}
              </span>
              <div className="min-w-0 pr-6">
                <DialogTitle className="truncate text-[17px] font-semibold tracking-tight text-[#17191c]">
                  {step === "phone" ? `登录${siteName}` : "输入验证码"}
                </DialogTitle>
                <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
                  <span
                    className={cn(
                      "h-1 rounded-full transition-all duration-200",
                      step === "phone" ? "w-6 bg-[#2563eb]" : "w-3 bg-[#93c5fd]",
                    )}
                  />
                  <span
                    className={cn(
                      "h-1 rounded-full transition-all duration-200",
                      step === "code" ? "w-6 bg-[#2563eb]" : "w-3 bg-[#e2e8f0]",
                    )}
                  />
                </div>
              </div>
            </div>
            <DialogDescription className="sr-only">
              {step === "phone" ? "登录" : "输入验证码"}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="px-6 pb-6 pt-5">
          {step === "phone" ? (
            <form action={requestFormAction} className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="modal-phone" className="text-xs font-medium text-[#4b5157]">
                  手机号
                </Label>
                <div className="flex h-12 items-center overflow-hidden rounded-xl border border-[#d8dde6] bg-[#fafbfc] transition-all focus-within:border-[#2563eb] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563eb]/15">
                  <span className="flex h-full w-14 shrink-0 items-center justify-center border-r border-[#e6e9ef] text-xs font-semibold text-[#525866] tabular-nums">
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
                    className="h-full border-0 bg-transparent px-3.5 text-[15px] font-medium tracking-[0.04em] text-[#17191c] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#98a0ab] tabular-nums shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    autoFocus
                    required
                  />
                </div>
              </div>

              {requestState.error ? (
                <Alert variant="destructive" className="py-2.5 text-xs">
                  <AlertCircle className="size-4" />
                  <AlertDescription className="text-xs leading-5">{requestState.error}</AlertDescription>
                </Alert>
              ) : null}

              <Button
                type="submit"
                disabled={requestPending}
                className="h-11 rounded-xl bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] text-sm font-medium shadow-[0_8px_20px_rgba(37,99,235,0.24)] transition-all hover:from-[#1d4ed8] hover:to-[#1e40af] hover:shadow-[0_10px_24px_rgba(37,99,235,0.3)]"
              >
                {requestPending ? <Loader2 className="size-4 animate-spin" /> : null}
                {requestPending ? "正在发送…" : "获取验证码"}
                {!requestPending ? <ArrowRight size={15} /> : null}
              </Button>
            </form>
          ) : (
            <div className="grid gap-4">
              <div className="flex items-center justify-between rounded-xl border border-[#eceef4] bg-[#f8f9fc] px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#202327] tabular-nums">
                  <Smartphone size={13} className="text-[#6b7280]" aria-hidden="true" />
                  {maskedPhone}
                </span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto px-0 text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8]"
                  onClick={() => {
                    setStep("phone");
                    setCode("");
                  }}
                >
                  更换手机号
                </Button>
              </div>

              <form action={verifyFormAction} className="grid gap-4">
                <input type="hidden" name="phone" value={phone} />
                <input type="hidden" name="next" value={next} />

                <div className="grid gap-2.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="modal-code" className="text-xs font-medium text-[#4b5157]">
                      6 位验证码
                    </Label>
                    {cooldown > 0 ? (
                      <span className="text-xs text-[#8a9099] tabular-nums">
                        {cooldown}s 后可重发
                      </span>
                    ) : null}
                  </div>

                  <div className="relative">
                    <input
                      id="modal-code"
                      name="code"
                      className="peer absolute inset-0 z-10 h-12 w-full cursor-text border-0 bg-transparent text-transparent caret-transparent shadow-none outline-none selection:bg-transparent focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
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
                      className="grid grid-cols-6 gap-2 peer-focus:[&_[data-active='true']]:border-[#2563eb] peer-focus:[&_[data-active='true']]:bg-white peer-focus:[&_[data-active='true']]:ring-2 peer-focus:[&_[data-active='true']]:ring-[#2563eb]/20 peer-focus:[&_[data-caret='true']]:opacity-100"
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
                              "relative grid h-12 place-items-center rounded-xl border font-mono text-lg font-semibold transition-all tabular-nums",
                              digit
                                ? "border-[#c7d2e2] bg-white text-[#17191c] shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                                : "border-[#e2e6ee] bg-[#fafbfc] text-[#98a0ab]",
                            )}
                          >
                            {digit || (
                              isActiveSlot ? (
                                <span
                                  data-caret="true"
                                  className="h-5 w-[1.5px] animate-pulse rounded-full bg-[#2563eb] opacity-0 transition-opacity"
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
                  <Alert variant="success" className="flex items-center justify-between gap-3 border-[#d8e5ff] bg-[#f4f8ff] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <AlertTitle className="text-xs font-medium text-[#4b5157]">演示验证码</AlertTitle>
                      <AlertDescription className="text-sm leading-none">
                        <strong className="font-mono text-[15px] font-semibold tracking-[0.18em] text-[#1d4ed8]">
                          {requestState.demoCode}
                        </strong>
                      </AlertDescription>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCode(requestState.demoCode ?? "")}
                      className="h-7 shrink-0 gap-1 rounded-lg bg-white px-2.5 text-xs font-medium text-[#1d4ed8] shadow-[0_1px_2px_rgba(37,99,235,0.1)] hover:bg-[#e8efff]"
                    >
                      {code === requestState.demoCode ? <Check size={12} /> : null}
                      {code === requestState.demoCode ? "已填入" : "填入"}
                    </Button>
                  </Alert>
                ) : null}

                {requestState.error ? (
                  <Alert variant="destructive" className="py-2.5 text-xs">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs leading-5">{requestState.error}</AlertDescription>
                  </Alert>
                ) : null}

                {verifyState.error ? (
                  <Alert variant="destructive" className="py-2.5 text-xs">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs leading-5">{verifyState.error}</AlertDescription>
                  </Alert>
                ) : null}

                <Button
                  type="submit"
                  disabled={verifyPending}
                  className="h-11 rounded-xl bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] text-sm font-medium shadow-[0_8px_20px_rgba(37,99,235,0.24)] transition-all hover:from-[#1d4ed8] hover:to-[#1e40af] hover:shadow-[0_10px_24px_rgba(37,99,235,0.3)]"
                >
                  {verifyPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  {verifyPending ? "正在验证…" : "登录并继续"}
                  {!verifyPending ? <ArrowRight size={15} /> : null}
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
                    className="h-8 gap-1.5 rounded-lg text-xs text-[#5f6670] hover:bg-[#f4f8ff] hover:text-[#1d4ed8]"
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
