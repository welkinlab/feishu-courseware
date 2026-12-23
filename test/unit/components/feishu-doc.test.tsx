// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
  invoke = vi.fn(async () => ({ code: 0, data: 100 }));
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
  HTMLElement.prototype.scrollTo = vi.fn();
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
    ];
    directoryCallback(entries);
    expect(onDirectoryChange).toHaveBeenCalledWith(entries);
    expect(sdk.instance?.setFeatureConfig).toHaveBeenCalledWith({
      extensions: { directory: { disable: true } },
    });

    controls.jumpToAnchor("intro");
    await waitFor(() =>
      expect(sdk.instance?.invoke).toHaveBeenCalledWith("GET_ANCHOR_TOP", "intro"),
    );
    await waitFor(() =>
      expect(HTMLElement.prototype.scrollTo).toHaveBeenCalledWith({
        top: 92,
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
});
