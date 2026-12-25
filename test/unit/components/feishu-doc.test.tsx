// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FeishuDoc, type DirectoryEntry, type DocControls } from "@/components/reader/feishu-doc";

interface FakeOptions {
  src: string;
  mount: HTMLElement;
  auth: Record<string, unknown>;
  onMountSuccess?: () => void;
  onMountTimeout?: () => void;
  onError?: (error: unknown) => void;
  onAuthError?: (error: unknown) => void;
}

const sdk = vi.hoisted(() => ({
  options: null as FakeOptions | null,
  instance: null as FakeDoc | null,
}));

class FakeDoc {
  start = vi.fn(async () => {});
  destroy = vi.fn();
  register = vi.fn();
  invoke = vi.fn<
    (method: string, anchor?: unknown) => Promise<{ code: number; data: number }>
  >(async () => ({ code: 0, data: 100 }));
  setFeatureConfig = vi.fn();

  constructor(options: FakeOptions) {
    sdk.options = options;
    sdk.instance = this;
  }
}

const fetchMock = vi.fn();

function configResponse(overrides: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      appId: "cli-test",
      timestamp: 1,
      nonceStr: "nonce",
      signature: "signature",
      url: "http://localhost:3000/",
      jsApiList: ["DocsComponent"],
      docUrl: "https://example.feishu.cn/docx/token",
      ...overrides,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverStub,
    configurable: true,
  });
  window.scrollTo = vi.fn();
});

beforeEach(() => {
  sdk.options = null;
  sdk.instance = null;
  window.sessionStorage.clear();
  fetchMock.mockReset();
  (window as Window & { DocComponentSdk?: typeof FakeDoc }).DocComponentSdk = FakeDoc;
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(cleanup);

describe("FeishuDoc", () => {
  it("请求签名、挂载 SDK，并处理目录、高度和锚点事件", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const onDirectoryChange = vi.fn();
    const onReady = vi.fn();
    const { unmount } = render(
      <div data-reader-scroll>
        <FeishuDoc
          articleSlug="article-1"
          onDirectoryChange={onDirectoryChange}
          onReady={onReady}
        />
      </div>,
    );

    expect(
      screen.getByRole("status", { name: "正在加载文档内容…" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(sdk.options).not.toBeNull());

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/feishu/config?article=article-1&url=http%3A%2F%2Flocalhost%3A3000%2F",
      { cache: "no-store" },
    );
    expect(sdk.options?.src).toBe("https://example.feishu.cn/docx/token");
    expect(sdk.options?.auth).toMatchObject({
      appId: "cli-test",
      signature: "signature",
    });

    await waitFor(() => expect(sdk.instance?.start).toHaveBeenCalled());
    await waitFor(() => expect(onReady).toHaveBeenCalled());
    const controls = onReady.mock.calls[0]?.[0] as DocControls;

    sdk.options?.onMountSuccess?.();
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "正在加载文档内容…" }),
      ).not.toBeInTheDocument(),
    );

    const mount = screen.getByLabelText("文档内容");
    const heightCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DOCUMENT_HEIGHT",
    )?.[1] as (payload: unknown) => void;
    heightCallback(900);
    expect(mount).toHaveStyle({ height: "900px" });

    const directoryCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DIRECTORY_CHANGE",
    )?.[1] as (payload: unknown) => void;
    const entries: DirectoryEntry[] = [
      { anchor: "intro", text: "介绍", indentLevel: 1 },
      { anchor: "setup", text: "环境准备", indentLevel: 2 },
    ];
    sdk.instance?.invoke.mockImplementation(async (method: string, anchor: unknown) => {
      if (method === "GET_DIRECTORY_DATA") {
        return { code: 0, data: entries as unknown as number };
      }
      return {
        code: 0,
        data: anchor === "setup" ? 600 : 100,
      };
    });
    directoryCallback(entries);
    expect(onDirectoryChange).toHaveBeenCalledWith(entries);
    expect(sdk.options).toMatchObject({
      config: {
        extensions: {
          directory: { disable: true },
        },
      },
    });

    controls.jumpToAnchor("intro");
    await waitFor(() =>
      expect(sdk.instance?.invoke).toHaveBeenCalledWith("GET_ANCHOR_TOP", "intro"),
    );
    await waitFor(() =>
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 16,
        behavior: "smooth",
      }),
    );

    unmount();
    expect(sdk.instance?.destroy).toHaveBeenCalled();
  });

  it("复用上次文档高度，减少重复访问的布局位移", async () => {
    window.sessionStorage.setItem("courseware:doc-height:article-1", "760");
    fetchMock.mockResolvedValue(configResponse());

    render(<FeishuDoc articleSlug="article-1" />);

    await waitFor(() =>
      expect(screen.getByLabelText("文档内容")).toHaveStyle({ height: "760px" }),
    );
  });

  it("签名接口失败时展示错误和重试按钮", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "当前账号无权访问该文章" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(<FeishuDoc articleSlug="article-1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "当前账号无权访问该文章",
    );
    expect(screen.getByText("文档暂时无法加载")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "重新加载" })).toBeInTheDocument();
  });

  it("SDK 错误码映射为用户可读提示", async () => {
    fetchMock.mockResolvedValue(configResponse());
    render(<FeishuDoc articleSlug="article-1" />);
    await waitFor(() => expect(sdk.options).not.toBeNull());

    sdk.options?.onError?.({ code: 4 });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "当前应用没有该文档的阅读权限，请在文档中为应用授权。",
    );
  });

  it("组件超时和鉴权失败都有独立提示", async () => {
    fetchMock.mockResolvedValue(configResponse());
    render(<FeishuDoc articleSlug="article-1" />);
    await waitFor(() => expect(sdk.options).not.toBeNull());

    sdk.options?.onMountTimeout?.();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "文档组件加载超时，请刷新重试。",
    );
  });

  it("页面滚动时根据飞书锚点位置实时同步当前章节高亮", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const onActiveAnchorChange = vi.fn();
    let scrollY = 0;

    render(<FeishuDoc articleSlug="article-1" onActiveAnchorChange={onActiveAnchorChange} />);

    await waitFor(() => expect(sdk.instance?.start).toHaveBeenCalled());

    const mount = screen.getByLabelText("文档内容");
    vi.spyOn(mount, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, -scrollY, 800, 1800),
    );

    sdk.instance?.invoke.mockImplementation(async (_method: string, anchor: unknown) => ({
      code: 0,
      data: anchor === "sec-2" ? 500 : anchor === "sec-3" ? 1100 : 80,
    }));

    const directoryCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DIRECTORY_CHANGE",
    )?.[1] as (payload: unknown) => void;
    directoryCallback([
      { anchor: "sec-1", text: "第一章", indentLevel: 1 },
      { anchor: "sec-2", text: "第二章", indentLevel: 1 },
      { anchor: "sec-3", text: "第三章", indentLevel: 1 },
    ]);

    await waitFor(() => expect(onActiveAnchorChange).toHaveBeenCalledWith("sec-1"));

    scrollY = 520;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(onActiveAnchorChange).toHaveBeenCalledWith("sec-2"));

    scrollY = 1080;
    window.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(onActiveAnchorChange).toHaveBeenCalledWith("sec-3"));
  });

  it("初始配置 URL 匹配时跳过 /api/feishu/config 请求", async () => {
    const initialConfig = {
      appId: "cli-test",
      timestamp: 1,
      nonceStr: "nonce",
      signature: "signature",
      url: "http://localhost:3000/",
      jsApiList: ["DocsComponent"],
      docUrl: "https://example.feishu.cn/docx/initial-token",
    };

    render(<FeishuDoc articleSlug="article-1" initialConfig={initialConfig} />);

    await waitFor(() => expect(sdk.options).not.toBeNull());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sdk.options?.src).toBe(initialConfig.docUrl);
  });

  it("相同文章下 initialConfig 对象引用变化不会销毁或重建文档实例", async () => {
    const initialConfig = {
      appId: "cli-test",
      timestamp: 1,
      nonceStr: "nonce",
      signature: "signature",
      url: "http://localhost:3000/",
      jsApiList: ["DocsComponent"],
      docUrl: "https://example.feishu.cn/docx/initial-token",
    };

    const { rerender } = render(
      <FeishuDoc articleSlug="article-1" initialConfig={initialConfig} />,
    );
    await waitFor(() => expect(sdk.instance?.start).toHaveBeenCalled());
    const firstInstance = sdk.instance;
    expect(fetchMock).not.toHaveBeenCalled();

    rerender(
      <FeishuDoc
        articleSlug="article-1"
        initialConfig={{ ...initialConfig, nonceStr: "next-nonce" }}
        onDirectoryChange={vi.fn()}
        onActiveAnchorChange={vi.fn()}
        onReady={vi.fn()}
      />,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sdk.instance).toBe(firstInstance);
    expect(firstInstance?.destroy).not.toHaveBeenCalled();
    expect(firstInstance?.start).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("父组件重渲染后回调始终使用最新引用且不重建实例", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const firstDirectoryChange = vi.fn();
    const latestDirectoryChange = vi.fn();

    const { rerender } = render(
      <FeishuDoc articleSlug="article-1" onDirectoryChange={firstDirectoryChange} />,
    );
    await waitFor(() => expect(sdk.instance?.start).toHaveBeenCalled());
    const firstInstance = sdk.instance;

    rerender(<FeishuDoc articleSlug="article-1" onDirectoryChange={latestDirectoryChange} />);

    const directoryCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DIRECTORY_CHANGE",
    )?.[1] as (payload: unknown) => void;
    directoryCallback([{ anchor: "intro", text: "介绍", indentLevel: 1 }]);

    expect(latestDirectoryChange).toHaveBeenCalledWith([
      { anchor: "intro", text: "介绍", indentLevel: 1 },
    ]);
    expect(firstDirectoryChange).not.toHaveBeenCalled();
    expect(firstInstance?.destroy).not.toHaveBeenCalled();
  });

  it("初始配置 URL 不匹配时回退 /api/feishu/config", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const initialConfig = {
      appId: "cli-test",
      timestamp: 1,
      nonceStr: "nonce",
      signature: "signature",
      url: "http://localhost:3000/other",
      jsApiList: ["DocsComponent"],
      docUrl: "https://example.feishu.cn/docx/initial-token",
    };

    render(<FeishuDoc articleSlug="article-1" initialConfig={initialConfig} />);

    await waitFor(() => expect(sdk.options).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sdk.options?.src).toBe("https://example.feishu.cn/docx/token");
  });

  it("初始配置鉴权失败后点击重新加载会重新拉取配置", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const initialConfig = {
      appId: "cli-test",
      timestamp: 1,
      nonceStr: "nonce",
      signature: "signature",
      url: "http://localhost:3000/",
      jsApiList: ["DocsComponent"],
      docUrl: "https://example.feishu.cn/docx/initial-token",
    };

    render(<FeishuDoc articleSlug="article-1" initialConfig={initialConfig} />);
    await waitFor(() => expect(sdk.options).not.toBeNull());
    const firstInstance = sdk.instance;

    sdk.options?.onAuthError?.(new Error("auth"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "内容鉴权失败，请刷新页面重新鉴权。",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(firstInstance?.destroy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "重新加载" }));

    await waitFor(() => expect(firstInstance?.destroy).toHaveBeenCalled());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sdk.instance).not.toBe(firstInstance));
    expect(sdk.options?.src).toBe("https://example.feishu.cn/docx/token");
  });

  it("挂载成功后才拉取目录，相同锚点序列不重复刷新，高度刷新防抖 350ms", async () => {
    fetchMock.mockResolvedValue(configResponse());
    const onDirectoryChange = vi.fn();

    render(<FeishuDoc articleSlug="article-1" onDirectoryChange={onDirectoryChange} />);
    await waitFor(() => expect(sdk.instance?.start).toHaveBeenCalled());

    expect(sdk.instance?.invoke).not.toHaveBeenCalledWith("GET_DIRECTORY_DATA");

    const entries: DirectoryEntry[] = [
      { anchor: "intro", text: "介绍", indentLevel: 1 },
      { anchor: "setup", text: "环境准备", indentLevel: 2 },
    ];
    sdk.instance?.invoke.mockImplementation(async (method: string, anchor: unknown) => {
      if (method === "GET_DIRECTORY_DATA") return { code: 0, data: entries as unknown as number };
      return { code: 0, data: anchor === "setup" ? 600 : 100 };
    });

    sdk.options?.onMountSuccess?.();
    await waitFor(() => expect(onDirectoryChange).toHaveBeenCalledTimes(1));
    expect(sdk.instance?.invoke).toHaveBeenCalledWith("GET_DIRECTORY_DATA");

    const anchorCalls = () =>
      sdk.instance?.invoke.mock.calls.filter(([method]) => method === "GET_ANCHOR_TOP").length ?? 0;
    await waitFor(() => expect(anchorCalls()).toBe(2));

    const directoryCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DIRECTORY_CHANGE",
    )?.[1] as (payload: unknown) => void;
    directoryCallback(entries);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onDirectoryChange).toHaveBeenCalledTimes(1);
    expect(anchorCalls()).toBe(2);

    directoryCallback([
      { anchor: "intro", text: "介绍", indentLevel: 1 },
      { anchor: "faq", text: "常见问题", indentLevel: 2 },
    ]);
    await waitFor(() => expect(onDirectoryChange).toHaveBeenCalledTimes(2));

    const setTimeoutSpy = vi.spyOn(window, "setTimeout");
    const heightCallback = sdk.instance?.register.mock.calls.find(
      ([event]) => event === "DOCUMENT_HEIGHT",
    )?.[1] as (payload: unknown) => void;
    heightCallback(760);
    expect(setTimeoutSpy.mock.calls.map((call) => call[1])).toContain(350);
  });
});
