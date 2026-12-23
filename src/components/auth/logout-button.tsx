"use client";

import { useFormStatus } from "react-dom";
import { Loader2, LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function LogoutSubmit({ dark = false }: { dark?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="sm" disabled={pending} className={dark ? "px-2 text-[#8fa499] hover:bg-white/10 hover:text-white" : "px-2 text-[#5f6670] hover:bg-[#f1f3f6] hover:text-[#1d4ed8]"}>
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
      {pending ? "退出中" : "退出"}
    </Button>
  );
}

export function LogoutButton({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <form action={logoutAction} className={cn("contents", className)}>
      <LogoutSubmit dark={dark} />
    </form>
  );
}
