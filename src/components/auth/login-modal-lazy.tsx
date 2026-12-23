"use client";

import dynamic from "next/dynamic";

const LoginModal = dynamic(
  () => import("./login-modal").then((module) => module.LoginModal),
  { ssr: false, loading: () => null },
);

/** 仅当 URL 显式打开登录弹窗时加载。 */
export function LoginModalLazy(props: {
  open: boolean;
  next: string;
  returnTo: string;
  siteName?: string;
}) {
  return <LoginModal {...props} />;
}
