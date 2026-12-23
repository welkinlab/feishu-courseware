"use client";

import { useActionState, useState, useTransition } from "react";
import { CalendarClock, Check, Loader2, Pencil, Plus } from "lucide-react";
import {
  addPhoneAction,
  togglePhoneAction,
  updateWhitelistUserAction,
  type WhitelistActionState,
} from "@/actions/admin";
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
  computeExpiryTimestamp,
  formatDateInputValue,
  parseExpiryDateInput,
  type ExpiryPreset,
} from "@/lib/auth/membership";
import { formatDate } from "@/lib/content/articles";
import type { UserRole, UserRow } from "@/lib/db/models";
import { cn } from "@/lib/utils";

const initialState: WhitelistActionState = {};

const ADD_EXPIRY_OPTIONS: Array<{ value: ExpiryPreset; label: string }> = [
  { value: "1y", label: "1 年" },
  { value: "3y", label: "3 年" },
  { value: "permanent", label: "永久" },
  { value: "custom", label: "选日期" },
];

type EditExpiryPreset = "keep" | ExpiryPreset;

function previewExpiryText(
  preset: EditExpiryPreset,
  customDate: string,
  currentExpiresAt: number | null,
): string {
  if (preset === "permanent") return "永久有效";
  if (preset === "keep") {
    return currentExpiresAt === null ? "永久有效" : `至 ${formatDate(currentExpiresAt)}`;
  }
  if (preset === "1y") return `至 ${formatDate(computeExpiryTimestamp(Date.now(), 1))}`;
  if (preset === "3y") return `至 ${formatDate(computeExpiryTimestamp(Date.now(), 3))}`;
  const parsed = parseExpiryDateInput(customDate);
  return parsed ? `至 ${formatDate(parsed)}` : "请选择日期";
}

export function AddPhoneForm({ canManageAdmins = false }: { canManageAdmins?: boolean }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("READER");
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>("3y");
  const [customDate, setCustomDate] = useState("");
  const [formKey, setFormKey] = useState(0);

  const effectiveRole: UserRole = canManageAdmins ? role : "READER";

  const [state, action, pending] = useActionState(
    async (previousState: WhitelistActionState, formData: FormData) => {
      const result = await addPhoneAction(previousState, formData);
      if (result.success) {
        setPhone("");
        setRole("READER");
        setExpiryPreset("3y");
        setCustomDate("");
        setOpen(false);
        showAdminToast(result.success);
      }
      return result;
    },
    initialState,
  );
  const phoneReady = phone.length === 11;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setPhone("");
      setRole("READER");
      setExpiryPreset("3y");
      setCustomDate("");
      setFormKey((value) => value + 1);
    }
  };

  const handleSelectExpiry = (next: ExpiryPreset) => {
    setExpiryPreset(next);
    if (next === "custom" && !customDate) {
      setCustomDate(formatDateInputValue(computeExpiryTimestamp()));
    }
  };

  return (
    <>
      <Button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="h-9 rounded-full bg-[#18181b] px-4 text-[13px] font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.98]"
      >
        <Plus size={14} aria-hidden="true" />
        <span>添加用户</span>
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="rounded-2xl border-[#e6e8ec] p-6 shadow-[0_20px_50px_rgba(15,23,42,0.12)] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold tracking-tight text-[#18181b]">
              添加白名单用户
            </DialogTitle>
          </DialogHeader>

          <form key={formKey} action={action} className="grid gap-4">
            <input type="hidden" name="role" value={effectiveRole} />
            <input
              type="hidden"
              name="expiryPreset"
              value={effectiveRole === "ADMIN" ? "permanent" : expiryPreset}
            />

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="phone" className="text-xs font-medium text-[#68707a]">
                  手机号
                </Label>
                <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
                  {phone.length}/11
                </span>
              </div>
              <div className="flex h-10 items-center overflow-hidden rounded-xl border border-[#e6e8ec] bg-[#f6f7f9] transition-[border-color,background-color,box-shadow] duration-150 hover:border-[#d4d8e0] focus-within:border-[#18181b] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#18181b]/8">
                <span className="flex h-full w-12 shrink-0 items-center justify-center border-r border-[#e6e8ec]/90 text-xs font-medium text-[#68707a] tabular-nums">
                  +86
                </span>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="请输入 11 位手机号"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
                  className="h-full border-0 bg-transparent px-3 text-[13.5px] font-medium tracking-[0.02em] text-[#18181b] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9ca3af] tabular-nums shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                  required
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "mr-2.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-[#18181b] text-white transition-[opacity,transform] duration-150",
                    phoneReady ? "scale-100 opacity-100" : "scale-75 opacity-0",
                  )}
                >
                  <Check size={10} strokeWidth={2.5} />
                </span>
              </div>
            </div>

            {canManageAdmins ? (
              <div className="grid gap-2">
                <span className="text-xs font-medium text-[#68707a]">身份</span>
                <div
                  role="radiogroup"
                  aria-label="选择角色"
                  className="inline-flex h-9 w-fit items-center gap-1 rounded-xl border border-[#e6e8ec] bg-[#f6f7f9] p-1"
                >
                  {(
                    [
                      { value: "READER", label: "读者" },
                      { value: "ADMIN", label: "管理员" },
                    ] as const
                  ).map((option) => {
                    const active = effectiveRole === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setRole(option.value)}
                        className={cn(
                          "h-full rounded-lg px-3.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                          active
                            ? "bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                            : "text-[#68707a] hover:text-[#18181b]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {effectiveRole === "READER" ? (
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#68707a]">会员有效期</span>
                  <span className="font-mono text-[11px] font-medium text-[#1690f0] tabular-nums">
                    {previewExpiryText(expiryPreset, customDate, null)}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="选择会员有效期"
                  className="inline-flex w-fit flex-wrap items-center gap-1 rounded-2xl bg-[#f0f1f4]/90 p-1"
                >
                  {ADD_EXPIRY_OPTIONS.map((option) => {
                    const active = expiryPreset === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelectExpiry(option.value)}
                        className={cn(
                          "h-7 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                          active
                            ? "bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                            : "text-[#68707a] hover:text-[#18181b]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {expiryPreset === "custom" ? (
                  <Input
                    type="date"
                    name="customExpiryDate"
                    aria-label="自定义到期日期"
                    value={customDate}
                    onChange={(event) => setCustomDate(event.target.value)}
                    required
                    className="h-9 rounded-xl border-[#e6e8ec] bg-white px-3 text-xs text-[#18181b] tabular-nums shadow-none focus-visible:border-[#18181b] focus-visible:ring-[#18181b]/10"
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-[#f6f7f9] px-3.5 py-2.5 text-xs">
                <span className="font-medium text-[#68707a]">会员有效期</span>
                <span className="font-medium text-[#18181b]">永久有效</span>
              </div>
            )}

            {state.error ? (
              <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter className="mt-1 gap-2 sm:gap-2">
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
                disabled={pending || !phoneReady}
                className="h-9 rounded-full bg-[#18181b] px-5 text-xs font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] active:scale-[0.98]"
              >
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                <span>{pending ? "正在添加…" : "加入白名单"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EditWhitelistUserDialog({
  user,
  isSelf,
  isInitialAdmin,
  canManageAdmins = false,
  isExpired = false,
}: {
  user: UserRow;
  isSelf: boolean;
  isInitialAdmin: boolean;
  canManageAdmins?: boolean;
  isExpired?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(user.phone);
  const [role, setRole] = useState<UserRole>(user.role);
  const [expiryPreset, setExpiryPreset] = useState<EditExpiryPreset>("keep");
  const [customDate, setCustomDate] = useState(() =>
    formatDateInputValue(user.expires_at ?? computeExpiryTimestamp()),
  );
  const [formKey, setFormKey] = useState(0);

  const [state, action, pending] = useActionState(
    async (previousState: WhitelistActionState, formData: FormData) => {
      const result = await updateWhitelistUserAction(previousState, formData);
      if (result.success) {
        setOpen(false);
        showAdminToast(result.success);
      }
      return result;
    },
    initialState,
  );

  const openWithPreset = (preset?: EditExpiryPreset) => {
    setPhone(user.phone);
    setRole(user.role);
    setExpiryPreset(preset ?? (user.role === "READER" ? "keep" : "3y"));
    setCustomDate(formatDateInputValue(user.expires_at ?? computeExpiryTimestamp()));
    setFormKey((value) => value + 1);
    setOpen(true);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      openWithPreset();
    } else {
      setOpen(false);
    }
  };

  const roleLocked = isInitialAdmin || isSelf || !canManageAdmins;
  const effectiveRole: UserRole = canManageAdmins ? role : user.role;
  const phoneLocked = isInitialAdmin;
  const phoneReady = phoneLocked || phone.length === 11;
  const editExpiryOptions: Array<{ value: EditExpiryPreset; label: string }> =
    user.role === "READER"
      ? [
          { value: "keep", label: "不改" },
          { value: "1y", label: "1 年" },
          { value: "3y", label: "3 年" },
          { value: "permanent", label: "永久" },
          { value: "custom", label: "选日期" },
        ]
      : ADD_EXPIRY_OPTIONS;

  return (
    <>
      {isExpired && !user.disabled_at ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => openWithPreset("3y")}
          className="h-8 rounded-full border-[#fed7aa] bg-[#fff7ed] px-3 text-xs font-medium text-[#c2410c] shadow-none transition-colors hover:border-[#fdba74] hover:bg-[#ffedd5]"
        >
          <CalendarClock size={12} aria-hidden="true" />
          <span>续期</span>
        </Button>
      ) : null}

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => openWithPreset()}
        className="h-8 rounded-full border-[#e6e8ec] bg-white px-3 text-xs font-medium text-[#3f3f46] shadow-none transition-[background-color,border-color,color] duration-150 hover:border-[#cfd4dc] hover:bg-[#f7f8fa] hover:text-[#18181b]"
      >
        <Pencil size={12} aria-hidden="true" />
        <span>编辑</span>
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="rounded-2xl border-[#e6e8ec] p-6 shadow-[0_20px_50px_rgba(15,23,42,0.12)] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold tracking-tight text-[#18181b]">
              编辑白名单用户
            </DialogTitle>
          </DialogHeader>

          <form key={formKey} action={action} className="grid gap-4">
            <input type="hidden" name="id" value={user.id} />
            <input type="hidden" name="role" value={effectiveRole} />
            <input
              type="hidden"
              name="expiryPreset"
              value={effectiveRole === "ADMIN" ? "permanent" : expiryPreset}
            />
            {phoneLocked ? <input type="hidden" name="phone" value={user.phone} /> : null}

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor={`edit-phone-${user.id}`} className="text-xs font-medium text-[#68707a]">
                  手机号
                </Label>
                {!phoneLocked ? (
                  <span className="font-mono text-[11px] text-[#9ca3af] tabular-nums">
                    {phone.length}/11
                  </span>
                ) : null}
              </div>
              <div
                className={cn(
                  "flex h-10 items-center overflow-hidden rounded-xl border border-[#e6e8ec] bg-[#f6f7f9] transition-[border-color,background-color,box-shadow] duration-150",
                  phoneLocked
                    ? "opacity-65"
                    : "hover:border-[#d4d8e0] focus-within:border-[#18181b] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#18181b]/8",
                )}
              >
                <span className="flex h-full w-12 shrink-0 items-center justify-center border-r border-[#e6e8ec]/90 text-xs font-medium text-[#68707a] tabular-nums">
                  +86
                </span>
                <Input
                  id={`edit-phone-${user.id}`}
                  name={phoneLocked ? undefined : "phone"}
                  type="tel"
                  inputMode="numeric"
                  disabled={phoneLocked}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))}
                  className="h-full border-0 bg-transparent px-3 text-[13.5px] font-medium tracking-[0.02em] text-[#18181b] tabular-nums shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                  required
                />
              </div>
            </div>

            {canManageAdmins ? (
              <div className="grid gap-2">
                <span className="text-xs font-medium text-[#68707a]">身份</span>
                <div
                  role="radiogroup"
                  aria-label="编辑用户角色"
                  className="inline-flex h-9 w-fit items-center gap-1 rounded-xl border border-[#e6e8ec] bg-[#f6f7f9] p-1"
                >
                  {(
                    [
                      { value: "READER", label: "读者" },
                      { value: "ADMIN", label: "管理员" },
                    ] as const
                  ).map((option) => {
                    const active = effectiveRole === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={roleLocked}
                        onClick={() => {
                          setRole(option.value);
                          if (option.value === "READER" && user.role === "ADMIN") {
                            setExpiryPreset("3y");
                          }
                        }}
                        className={cn(
                          "h-full rounded-lg px-3.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-55",
                          active
                            ? "bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                            : "text-[#68707a] hover:text-[#18181b]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {effectiveRole === "READER" ? (
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#68707a]">会员有效期</span>
                  <span className="font-mono text-[11px] font-medium text-[#1690f0] tabular-nums">
                    {previewExpiryText(expiryPreset, customDate, user.expires_at)}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="编辑会员有效期"
                  className="flex flex-wrap items-center gap-1 rounded-2xl bg-[#f0f1f4]/90 p-1"
                >
                  {editExpiryOptions.map((option) => {
                    const active = expiryPreset === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setExpiryPreset(option.value);
                          if (option.value === "custom" && !customDate) {
                            setCustomDate(formatDateInputValue(computeExpiryTimestamp()));
                          }
                        }}
                        className={cn(
                          "h-7 rounded-full px-3 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                          active
                            ? "bg-white text-[#18181b] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                            : "text-[#68707a] hover:text-[#18181b]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {expiryPreset === "custom" ? (
                  <Input
                    type="date"
                    name="customExpiryDate"
                    aria-label="编辑自定义到期日期"
                    value={customDate}
                    onChange={(event) => setCustomDate(event.target.value)}
                    required
                    className="h-9 rounded-xl border-[#e6e8ec] bg-white px-3 text-xs text-[#18181b] tabular-nums shadow-none focus-visible:border-[#18181b] focus-visible:ring-[#18181b]/10"
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-[#f6f7f9] px-3.5 py-2.5 text-xs">
                <span className="font-medium text-[#68707a]">会员有效期</span>
                <span className="font-medium text-[#18181b]">永久有效</span>
              </div>
            )}

            {state.error ? (
              <Alert variant="destructive" className="rounded-xl py-2.5 text-xs">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter className="mt-1 gap-2 sm:gap-2">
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
                disabled={pending || !phoneReady}
                className="h-9 rounded-full bg-[#18181b] px-5 text-xs font-medium text-white shadow-none hover:bg-[#27272a]"
              >
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                <span>{pending ? "保存中…" : "保存修改"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function TogglePhoneForm({
  id,
  phone,
  disabled,
  role = "READER",
}: {
  id: string;
  phone?: string;
  disabled: boolean;
  role?: UserRole;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleConfirm = () => {
    const data = new FormData();
    data.set("id", id);
    startTransition(async () => {
      await togglePhoneAction(data);
      setOpen(false);
      showAdminToast(disabled ? "账号已重新启用" : "账号已停用");
    });
  };

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        className={
          disabled
            ? "h-8 rounded-full border-transparent bg-[#18181b] px-3 text-xs font-medium text-white shadow-none transition-[background-color,transform] duration-150 hover:bg-[#27272a] hover:text-white active:scale-[0.98]"
            : "h-8 rounded-full border-[#fecaca] bg-white px-3 text-xs font-medium text-[#dc2626] shadow-none transition-[background-color,border-color,transform] duration-150 hover:border-[#fca5a5] hover:bg-[#fef2f2] hover:text-[#b91c1c] active:scale-[0.98]"
        }
      >
        {disabled ? "重新启用" : "停用"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl border-[#e6e8ec] p-6 shadow-[0_20px_50px_rgba(15,23,42,0.12)] sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold tracking-tight text-[#18181b]">
              {disabled
                ? role === "ADMIN"
                  ? "重新启用管理员"
                  : "重新启用账号"
                : role === "ADMIN"
                  ? "停用管理员"
                  : "停用账号"}
            </DialogTitle>
          </DialogHeader>

          {phone ? (
            <div className="flex items-center justify-between rounded-xl bg-[#f6f7f9] px-3.5 py-2.5 text-xs">
              <span className="text-[#68707a]">手机号</span>
              <strong className="font-mono text-[13px] font-medium text-[#18181b] tabular-nums">
                {phone}
              </strong>
            </div>
          ) : null}

          <DialogFooter className="mt-1 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setOpen(false)}
              className="h-9 rounded-full border-[#e6e8ec] px-4 text-xs font-medium text-[#525866] shadow-none hover:bg-[#f7f8fa]"
            >
              取消
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={handleConfirm}
              className={
                disabled
                  ? "h-9 rounded-full bg-[#18181b] px-5 text-xs font-medium text-white shadow-none hover:bg-[#27272a]"
                  : "h-9 rounded-full bg-[#dc2626] px-5 text-xs font-medium text-white shadow-none hover:bg-[#b91c1c]"
              }
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              <span>{pending ? "处理中…" : disabled ? "确认启用" : "确认停用"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
