"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus } from "lucide-react";
import { addPhoneAction, togglePhoneAction, type WhitelistActionState } from "@/actions/admin";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: WhitelistActionState = {};

export function AddPhoneForm() {
  const [state, action, pending] = useActionState(addPhoneAction, initialState);
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(240px,1fr)_auto] sm:items-end">
        <div className="grid gap-2">
          <Label htmlFor="phone">手机号</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            placeholder="请输入中国大陆手机号"
            className="h-11 rounded-xl border-[#d5d9de] bg-white"
            required
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {pending ? "正在添加…" : "加入白名单"}
        </Button>
      </div>
      {state.error ? <Alert variant="destructive"><AlertDescription>{state.error}</AlertDescription></Alert> : null}
      {state.success ? <Alert variant="success"><AlertDescription>{state.success}</AlertDescription></Alert> : null}
    </form>
  );
}

function ToggleSubmit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" variant={disabled ? "default" : "destructive"} disabled={pending}>
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
      {pending ? "处理中…" : disabled ? "重新启用" : "停用"}
    </Button>
  );
}

export function TogglePhoneForm({ id, disabled }: { id: string; disabled: boolean }) {
  return (
    <form
      action={togglePhoneAction}
      onSubmit={(event) => {
        if (!disabled && !window.confirm("确定停用该手机号吗？停用后会删除其现有登录会话。")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <ToggleSubmit disabled={disabled} />
    </form>
  );
}
