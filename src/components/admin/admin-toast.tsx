"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

const TOAST_EVENT = "admin-toast:show";
const TOAST_DURATION_MS = 2400;

interface ToastPayload {
  id: number;
  message: string;
}

let nextToastId = 1;

/** 触发后台底部轻量反馈提示（无依赖、可跨组件调用）。 */
export function showAdminToast(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ToastPayload>(TOAST_EVENT, {
      detail: { id: nextToastId++, message },
    }),
  );
}

/** 挂载在 AdminLayout 中，为弹窗保存、状态切换和复制提供即时视觉反馈。 */
export function AdminToastViewport() {
  const [toast, setToast] = useState<ToastPayload | null>(null);

  useEffect(() => {
    let timer = 0;

    const handleShow = (event: Event) => {
      const detail = (event as CustomEvent<ToastPayload>).detail;
      if (!detail?.message) return;
      setToast(detail);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setToast((current) => (current?.id === detail.id ? null : current));
      }, TOAST_DURATION_MS);
    };

    window.addEventListener(TOAST_EVENT, handleShow);
    return () => {
      window.removeEventListener(TOAST_EVENT, handleShow);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      <button
        type="button"
        onClick={() => setToast(null)}
        className="animate-lumno-peek-in pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#18181b] px-4 py-2 text-xs font-medium text-white shadow-[0_12px_32px_rgba(15,23,42,0.22)]"
      >
        <span className="grid size-4 place-items-center rounded-full bg-[#1690f0] text-white">
          <Check size={10} strokeWidth={3} aria-hidden="true" />
        </span>
        <span>{toast.message}</span>
      </button>
    </div>
  );
}
