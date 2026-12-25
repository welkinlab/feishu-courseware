"use client";

import { forwardRef, useEffect, useState, type ComponentProps, type MouseEvent } from "react";
import { LoginModalLazy } from "./login-modal-lazy";

export const LOGIN_OPEN_EVENT = "courseware:login-open";

/** 在当前页面以纯客户端状态打开登录弹窗，不触发 RSC 导航。 */
export function openLoginModal() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(LOGIN_OPEN_EVENT));
}

/**
 * 登录入口：保留真实 href 作为深链回退，普通点击仅打开当前页弹窗。
 * 带修饰键或中键点击时仍交由浏览器按链接默认行为处理。
 */
export const LoginTrigger = forwardRef<
  HTMLAnchorElement,
  ComponentProps<"a"> & { href: string }
>(function LoginTrigger({ href, onClick, ...props }, ref) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    openLoginModal();
  };

  return <a ref={ref} href={href} onClick={handleClick} {...props} />;
});

/** 轻量宿主：始终挂载于阅读页，仅在首次打开后才加载登录弹窗代码块。 */
export function LoginModalHost({
  initialOpen,
  next,
  siteName,
}: {
  initialOpen: boolean;
  next: string;
  siteName?: string;
}) {
  const [open, setOpen] = useState(initialOpen);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener(LOGIN_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(LOGIN_OPEN_EVENT, handleOpen);
  }, []);

  if (!open) return null;

  return <LoginModalLazy open={open} next={next} siteName={siteName} onOpenChange={setOpen} />;
}
