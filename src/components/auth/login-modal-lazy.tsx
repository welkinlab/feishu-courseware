"use client";

import dynamic from "next/dynamic";

const LoginModal = dynamic(
  () => import("./login-modal").then((module) => module.LoginModal),
  { ssr: false, loading: () => null },
);

/** 仅在弹窗打开时加载登录弹窗代码块。 */
export function LoginModalLazy(props: {
  open: boolean;
  next: string;
  siteName?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  return <LoginModal {...props} />;
}
