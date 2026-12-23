// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReaderScrollChrome } from "@/components/reader/reader-chrome";

let mockScrollY = 0;

beforeEach(() => {
  mockScrollY = 0;
  Object.defineProperty(window, "scrollY", {
    get: () => mockScrollY,
    configurable: true,
  });
  window.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
    if (typeof options === "object" && options && typeof options.top === "number") {
      mockScrollY = options.top;
    }
  }) as typeof window.scrollTo;
  vi.useFakeTimers();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
    window.setTimeout(() => cb(0), 0),
  );
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    window.clearTimeout(id);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ReaderScrollChrome", () => {
  it("不渲染顶部进度条，滚过阈值后支持一键回到顶部", () => {
    const { container, rerender } = render(<ReaderScrollChrome articleKey="article-1" />);

    const topButton = screen.getByRole("button", { name: "回到顶部" });
    expect(topButton).toHaveClass("opacity-0");
    expect(container.querySelector("[style*='scaleX']")).toBeNull();

    mockScrollY = 500;
    act(() => {
      fireEvent.scroll(window);
      vi.runAllTimers();
    });

    expect(topButton).toHaveClass("opacity-100");
    fireEvent.click(topButton);
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });

    mockScrollY = 480;
    rerender(<ReaderScrollChrome articleKey="article-2" />);
    expect(mockScrollY).toBe(0);
  });

  it("滚过头图后触发 entering -> floating 悬浮态，回顶后触发 exiting -> hero 退出动画", () => {
    const { rerender, unmount } = render(
      <div>
        <header data-reader-header data-testid="header" />
        <ReaderScrollChrome articleKey="article-1" />
        <div data-reader-banner data-testid="banner" />
      </div>,
    );

    const header = screen.getByTestId("header");
    const banner = screen.getByTestId("banner");

    let bannerBottom = 180;
    vi.spyOn(banner, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, bannerBottom - 120, 960, 120),
    );

    act(() => {
      vi.advanceTimersByTime(16);
    });
    expect(header).toHaveAttribute("data-nav-state", "hero");
    expect(header).not.toHaveAttribute("data-scrolled");

    mockScrollY = 220;
    bannerBottom = -10;
    act(() => {
      fireEvent.scroll(window);
      vi.advanceTimersByTime(16);
    });
    expect(header).toHaveAttribute("data-nav-state", "entering");
    expect(header).toHaveAttribute("data-scrolled", "true");

    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(header).toHaveAttribute("data-nav-state", "floating");

    mockScrollY = 20;
    bannerBottom = 140;
    act(() => {
      fireEvent.scroll(window);
      vi.advanceTimersByTime(16);
    });
    expect(header).toHaveAttribute("data-nav-state", "exiting");

    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(header).toHaveAttribute("data-nav-state", "hero");
    expect(header).not.toHaveAttribute("data-scrolled");

    mockScrollY = 260;
    bannerBottom = -20;
    act(() => {
      fireEvent.scroll(window);
      vi.runAllTimers();
    });
    expect(header).toHaveAttribute("data-nav-state", "floating");

    rerender(
      <div>
        <header data-reader-header data-testid="header" />
        <ReaderScrollChrome articleKey="article-2" />
        <div data-reader-banner data-testid="banner" />
      </div>,
    );
    expect(mockScrollY).toBe(0);
    expect(header).toHaveAttribute("data-nav-state", "hero");

    unmount();
    expect(header).toHaveAttribute("data-nav-state", "hero");
  });
});
