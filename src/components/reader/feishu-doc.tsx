"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FEISHU_SDK_URL } from "@/lib/feishu/sdk";

export interface DirectoryEntry {
  anchor?: string;
  text: string;
  indentLevel: number;
}

interface DocComponentInstance {
  start: () => Promise<void>;
  destroy: () => void;
  register: (event: string, callback: (payload: unknown) => void) => void;
  invoke: (method: string, ...args: unknown[]) => Promise<{ code: number; msg?: string; data?: unknown }>;
  setFeatureConfig?: (config: { extensions: Record<string, unknown> }) => void;
}

export interface DocControls {
  jumpToAnchor: (anchor: string) => void;
}

export interface FeishuConfig {
  appId: string;
  timestamp: number;
  nonceStr: string;
  signature: string;
  url: string;
  jsApiList: string[];
  docUrl: string;
}

interface DocComponentOptions {
  src: string;
  mount: HTMLElement;
  auth: {
    appId: string;
    timestamp: number;
    nonceStr: string;
    signature: string;
    url: string;
    jsApiList: string[];
  };
  config: {
    extensions: Record<string, unknown>;
  };
  size: {
    width: string;
    height: string | number;
    minHeight?: string | number;
  };
  theme: "light";
  onMountSuccess?: () => void;
  onMountTimeout?: () => void;
  onError?: (error: unknown) => void;
  onAuthError?: (error: unknown) => void;
}

type DocComponentConstructor = new (options: DocComponentOptions) => DocComponentInstance;

declare global {
  interface Window {
    DocComponentSdk?: DocComponentConstructor;
  }
}

let sdkPromise: Promise<void> | null = null;

function loadSdk() {
  if (window.DocComponentSdk) return Promise.resolve();
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = FEISHU_SDK_URL;
    script.async = true;
    script.fetchPriority = "high";
    script.onload = () => resolve();
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("文档组件加载失败"));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

const HEIGHT_STORAGE_PREFIX = "courseware:doc-height:";
const MIN_DOC_HEIGHT = 500;
const JUMP_TOP_OFFSET = 84;
const SCROLL_SPY_READING_OFFSET = 132;
const JUMP_LOCK_MS = 550;
const HEIGHT_ANCHOR_REFRESH_DEBOUNCE_MS = 350;

function heightStorageKey(articleSlug: string) {
  const bucket = typeof window !== "undefined" && window.innerWidth < 768 ? "m" : "d";
  return `${HEIGHT_STORAGE_PREFIX}${bucket}:${articleSlug}`;
}

function readStoredHeight(articleSlug: string) {
  if (typeof window === "undefined") return null;
  try {
    const value = Number(
      window.sessionStorage.getItem(heightStorageKey(articleSlug)) ??
        window.sessionStorage.getItem(`${HEIGHT_STORAGE_PREFIX}${articleSlug}`),
    );
    return Number.isFinite(value) && value >= MIN_DOC_HEIGHT ? value : null;
  } catch {
    return null;
  }
}

function storeHeight(articleSlug: string, height: number) {
  try {
    window.sessionStorage.setItem(heightStorageKey(articleSlug), String(height));
  } catch {
    // sessionStorage 不可用时不影响文档渲染
  }
}

const COMPONENT_ERROR_MESSAGES: Record<string, string> = {
  "4": "当前应用没有该文档的阅读权限，请在文档中为应用授权。",
  "1002": "文档已被删除。",
  "1004": "文档不存在或链接有误。",
  "-8": "网络异常，文档内容加载失败，请检查网络后重试。",
  "1": "文档服务请求失败，请稍后重试。",
  "-100": "暂不支持该文档地址。",
  "-500": "文档加载失败，请刷新重试。",
};

function componentErrorMessage(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : String(error);
  return COMPONENT_ERROR_MESSAGES[code] ?? `文档组件错误：${errorMessage(error)}`;
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return "未知错误";
  }
}

export function FeishuDoc({
  articleSlug,
  initialConfig,
  onDirectoryChange,
  onActiveAnchorChange,
  onReady,
}: {
  articleSlug: string;
  initialConfig?: FeishuConfig;
  onDirectoryChange?: (entries: DirectoryEntry[]) => void;
  onActiveAnchorChange?: (anchor: string | null) => void;
  onReady?: (controls: DocControls) => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const initialConfigRef = useRef(initialConfig);
  const onDirectoryChangeRef = useRef(onDirectoryChange);
  const onActiveAnchorChangeRef = useRef(onActiveAnchorChange);
  const onReadyRef = useRef(onReady);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("正在加载文档内容…");
  const [reservedHeight, setReservedHeight] = useState<number | null>(() =>
    readStoredHeight(articleSlug),
  );
  const [retryNonce, setRetryNonce] = useState(0);

  // 每次父组件重渲染后同步最新 props，挂载 effect 只依赖文章与重试计数，避免重建文档实例。
  useEffect(() => {
    initialConfigRef.current = initialConfig;
    onDirectoryChangeRef.current = onDirectoryChange;
    onActiveAnchorChangeRef.current = onActiveAnchorChange;
    onReadyRef.current = onReady;
  }, [initialConfig, onDirectoryChange, onActiveAnchorChange, onReady]);

  useEffect(() => {
    const currentInitialConfig = initialConfigRef.current;
    let cancelled = false;
    let component: DocComponentInstance | null = null;
    let loadingTimer: number | undefined;
    let heightRefreshTimer: number | undefined;
    let scrollFrame = 0;
    let scrollCleanup: (() => void) | undefined;
    let triggerDirectoryLoad: (() => void) | undefined;

    const clearLoadingTimer = () => {
      if (loadingTimer) window.clearTimeout(loadingTimer);
      loadingTimer = undefined;
    };

    const clearHeightRefreshTimer = () => {
      if (heightRefreshTimer) window.clearTimeout(heightRefreshTimer);
      heightRefreshTimer = undefined;
    };

    const teardownInstance = () => {
      clearHeightRefreshTimer();
      if (scrollFrame) {
        window.cancelAnimationFrame(scrollFrame);
        scrollFrame = 0;
      }
      scrollCleanup?.();
      scrollCleanup = undefined;
      component?.destroy();
      component = null;
      triggerDirectoryLoad = undefined;
    };

    async function fetchConfig() {
      const pageUrl = `${window.location.origin}${window.location.pathname}`;
      return fetch(
        `/api/feishu/config?article=${encodeURIComponent(articleSlug)}&url=${encodeURIComponent(pageUrl)}`,
        { cache: "no-store" },
      ).then(async (response) => {
        const config = (await response.json()) as FeishuConfig & { error?: string; detail?: string };
        if (!response.ok) {
          throw new Error(config.detail || config.error || `鉴权接口失败：${response.status}`);
        }
        return config;
      });
    }

    async function mountDocument() {
      try {
        setStatus("loading");
        setMessage("正在加载文档内容…");
        clearLoadingTimer();
        loadingTimer = window.setTimeout(() => {
          if (cancelled) return;
          setStatus("error");
          setMessage("文档加载超时，请检查网络或 Chrome 扩展后重试。");
        }, 30000);

        const pageUrl = `${window.location.origin}${window.location.pathname}`;
        const useInitialConfig =
          retryNonce === 0 &&
          Boolean(currentInitialConfig) &&
          currentInitialConfig?.url === pageUrl;
        const configPromise =
          useInitialConfig && currentInitialConfig
            ? Promise.resolve(currentInitialConfig)
            : fetchConfig();

        const [config] = await Promise.all([configPromise, loadSdk()]);
        if (cancelled || !mountRef.current || !window.DocComponentSdk) return;

        const created: DocComponentInstance = new window.DocComponentSdk({
          src: config.docUrl,
          mount: mountRef.current,
          auth: {
            appId: config.appId,
            timestamp: config.timestamp,
            nonceStr: config.nonceStr,
            signature: config.signature,
            url: config.url,
            jsApiList: config.jsApiList,
          },
          config: {
            extensions: {
              suiteNavBar: {
                disable: true,
                docComponentHeader: {
                  height: 0,
                  bottomLine: { disable: true },
                  moreMenu: { enable: false },
                  shareBtn: { enable: false },
                  collabAvatar: { enable: false },
                },
              },
              content: {
                readonly: true,
                titleVisible: true,
                padding: [0, 0, 0, 0],
                maxWidth: 1100,
                background: "#ffffff",
                scrollbar: { enable: false },
                unscrollable: true,
                border: { enable: false },
                toolbox: { enable: false },
              },
              comment: {
                partial: { disable: true },
                global: { disable: true },
              },
              like: { disable: true },
              footer: { enable: false },
              fullscreen: { enable: false },
              directory: { disable: true },
            },
          },
          size: { width: "100%", height: 500, minHeight: 500 },
          theme: "light",
          onMountSuccess: () => {
            if (cancelled || component !== created) return;
            clearLoadingTimer();
            setStatus("ready");
            setMessage("文档已加载");
            triggerDirectoryLoad?.();
          },
          onMountTimeout: () => {
            if (cancelled || component !== created) return;
            clearLoadingTimer();
            setStatus("error");
            setMessage("文档组件加载超时，请刷新重试。");
          },
          onError: (error) => {
            if (cancelled || component !== created) return;
            clearLoadingTimer();
            setStatus("error");
            setMessage(componentErrorMessage(error));
          },
          onAuthError: () => {
            if (cancelled || component !== created) return;
            clearLoadingTimer();
            setStatus("error");
            setMessage("内容鉴权失败，请刷新页面重新鉴权。");
          },
        });
        component = created;

        await created.start();
        if (cancelled || !mountRef.current || component !== created) return;

        const instance = created;
        const mount = mountRef.current;

        let latestEntries: DirectoryEntry[] = [];
        let anchorPositions: Array<{ anchor: string; top: number }> = [];
        let lastActiveAnchor: string | null = null;
        let jumpLockUntil = 0;
        let refreshSeq = 0;
        let lastAnchorSignature: string | null = null;

        const syncActiveAnchor = () => {
          if (cancelled || anchorPositions.length === 0) return;
          if (Date.now() < jumpLockUntil) return;

          const readingTop = -mount.getBoundingClientRect().top + SCROLL_SPY_READING_OFFSET;

          let nextActive = anchorPositions[0]?.anchor ?? null;
          for (const item of anchorPositions) {
            if (item.top <= readingTop) {
              nextActive = item.anchor;
            } else {
              break;
            }
          }

          if (nextActive !== lastActiveAnchor) {
            lastActiveAnchor = nextActive;
            onActiveAnchorChangeRef.current?.(nextActive);
          }
        };

        const scheduleActiveSync = () => {
          if (scrollFrame || cancelled) return;
          scrollFrame = window.requestAnimationFrame(() => {
            scrollFrame = 0;
            syncActiveAnchor();
          });
        };

        const refreshAnchorPositions = async () => {
          const seq = ++refreshSeq;
          const anchors = latestEntries
            .map((entry) => entry.anchor)
            .filter((anchor): anchor is string => Boolean(anchor));

          if (anchors.length === 0) {
            anchorPositions = [];
            return;
          }

          const results = await Promise.all(
            anchors.map(async (anchor) => {
              try {
                const res = await instance.invoke("GET_ANCHOR_TOP", anchor);
                const top = Number(res.data);
                if (res.code === 0 && Number.isFinite(top) && top >= 0) {
                  return { anchor, top };
                }
              } catch {
                // 单个锚点读取失败时跳过
              }
              return null;
            }),
          );

          if (cancelled || component !== instance || seq !== refreshSeq) return;
          anchorPositions = results
            .filter((item): item is { anchor: string; top: number } => item !== null)
            .sort((a, b) => a.top - b.top);
          syncActiveAnchor();
        };

        window.addEventListener("scroll", scheduleActiveSync, { passive: true });
        window.addEventListener("resize", scheduleActiveSync, { passive: true });
        scrollCleanup = () => {
          window.removeEventListener("scroll", scheduleActiveSync);
          window.removeEventListener("resize", scheduleActiveSync);
        };

        instance.register("DOCUMENT_HEIGHT", (payload) => {
          if (cancelled) return;
          const value = typeof payload === "number"
            ? payload
            : typeof payload === "string"
              ? Number.parseFloat(payload)
              : payload && typeof payload === "object" && "height" in payload
                ? Number.parseFloat(String(payload.height))
                : 0;
          if (!Number.isFinite(value) || value <= 0) return;
          mount.style.height = `${value}px`;
          setReservedHeight(value);
          storeHeight(articleSlug, value);

          if (latestEntries.length > 0) {
            clearHeightRefreshTimer();
            heightRefreshTimer = window.setTimeout(() => {
              void refreshAnchorPositions();
            }, HEIGHT_ANCHOR_REFRESH_DEBOUNCE_MS);
          }
        });

        const applyDirectory = (entries: DirectoryEntry[]) => {
          if (cancelled) return;
          const signature = entries
            .map((entry) => entry.anchor ?? "")
            .join("\u0001");
          if (signature === lastAnchorSignature) return;
          lastAnchorSignature = signature;
          latestEntries = entries;
          onDirectoryChangeRef.current?.(latestEntries);
          void refreshAnchorPositions();
        };

        instance.register("DIRECTORY_CHANGE", (payload) => {
          if (cancelled || !Array.isArray(payload)) return;
          applyDirectory(payload as DirectoryEntry[]);
        });

        const loadDirectoryData = async () => {
          try {
            const res = await instance.invoke("GET_DIRECTORY_DATA");
            if (!cancelled && res.code === 0 && Array.isArray(res.data) && res.data.length > 0) {
              applyDirectory(res.data as DirectoryEntry[]);
            }
          } catch {
            // 部分文档不支持或无目录时静默忽略
          }
        };

        triggerDirectoryLoad = () => {
          void loadDirectoryData();
        };

        const jumpToAnchor = (anchor: string) => {
          jumpLockUntil = Date.now() + JUMP_LOCK_MS;
          lastActiveAnchor = anchor;
          onActiveAnchorChangeRef.current?.(anchor);
          void (async () => {
            try {
              const result = await instance.invoke("GET_ANCHOR_TOP", anchor);
              const anchorTop = Number(result.data);
              if (result.code !== 0 || !Number.isFinite(anchorTop) || anchorTop < 0) return;
              const mountTop = mount.getBoundingClientRect().top + window.scrollY;
              window.scrollTo({ top: Math.max(0, mountTop + anchorTop - JUMP_TOP_OFFSET), behavior: "smooth" });
            } catch {
              // 锚点不可用时保持当前位置
            }
          })();
        };
        onReadyRef.current?.({ jumpToAnchor });
      } catch (error) {
        if (cancelled) return;
        clearLoadingTimer();
        setStatus("error");
        setMessage(errorMessage(error));
      }
    }

    void mountDocument();

    return () => {
      cancelled = true;
      clearLoadingTimer();
      teardownInstance();
    };
  }, [articleSlug, retryNonce]);

  return (
    <div className="relative w-full overflow-hidden bg-white">
      <div
        ref={mountRef}
        className="min-h-[500px] w-full bg-[#ffffff]"
        style={reservedHeight ? { height: `${reservedHeight}px` } : undefined}
        aria-label="文档内容"
      />
      {status !== "ready" ? (
        <div
          className={
            status === "loading"
              ? "absolute inset-0 flex flex-col items-start justify-start bg-[#ffffff] pt-4 text-[#5f6670]"
              : "absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#ffffff] px-6 text-center text-[#5f6670]"
          }
          role={status === "error" ? "alert" : "status"}
        >
          {status === "loading" ? (
            <div className="w-full max-w-3xl" role="status" aria-label={message}>
              <Skeleton className="h-8 w-64 max-w-[75%] rounded-lg bg-[#eef1f5]" />
              <div className="mt-4 flex gap-3">
                <Skeleton className="h-3.5 w-24 rounded bg-[#f2f4f7]" />
                <Skeleton className="h-3.5 w-32 rounded bg-[#f2f4f7]" />
              </div>
              <div className="mt-7 grid gap-3">
                <Skeleton className="h-4 w-full rounded bg-[#f2f4f7]" />
                <Skeleton className="h-4 w-11/12 rounded bg-[#f2f4f7]" />
                <Skeleton className="h-4 w-4/5 rounded bg-[#f2f4f7]" />
              </div>
              <Skeleton className="mt-7 h-52 w-full rounded-xl bg-[#eef1f5]" />
              <div className="mt-7 grid gap-3">
                <Skeleton className="h-4 w-full rounded bg-[#f2f4f7]" />
                <Skeleton className="h-4 w-5/6 rounded bg-[#f2f4f7]" />
                <Skeleton className="h-4 w-2/3 rounded bg-[#f2f4f7]" />
              </div>
            </div>
          ) : (
            <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-[#eceef2] bg-[#fafbfc] px-8 py-8">
              <div className="grid size-12 place-items-center rounded-xl bg-[#fef2f2] text-base font-semibold text-[#dc2626]">
                !
              </div>
              <div className="grid gap-1">
                <p className="m-0 text-sm font-medium text-[#202327]">文档暂时无法加载</p>
                <p className="m-0 text-xs leading-6 text-[#6b7280]">{message}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRetryNonce((value) => value + 1)}
                className="mt-1 h-9 rounded-lg bg-white px-4 text-xs"
              >
                重新加载
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
