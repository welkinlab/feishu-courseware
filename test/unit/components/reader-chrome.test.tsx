// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReaderScrollChrome } from "@/components/reader/reader-chrome";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
    window.setTimeout(() => cb(0), 0),
  );
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    window.clearTimeout(id);
  });
  HTMLElement.prototype.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ReaderScrollChrome", () => {
  it("监听滚动进度并在滚过阈值后支持一键回到顶部", () => {
    const { rerender } = render(
      <div>
        <ReaderScrollChrome articleKey="article-1" />
        <div data-reader-scroll data-testid="scroller">
          <div>内容</div>
        </div>
      </div>,
    );

    const scroller = screen.getByTestId("scroller");
    Object.defineProperty(scroller, "scrollHeight", { value: 2000, configurable: true });
    Object.defineProperty(scroller, "clientHeight", { value: 1000, configurable: true });
    Object.defineProperty(scroller, "scrollTop", { value: 500, writable: true, configurable: true });

    const topButton = screen.getByRole("button", { name: "回到顶部" });
    expect(topButton).toHaveClass("opacity-0");

    act(() => {
      fireEvent.scroll(scroller);
      vi.runAllTimers();
    });

    expect(topButton).toHaveClass("opacity-100");
    fireEvent.click(topButton);
    expect(HTMLElement.prototype.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });

    rerender(
      <div>
        <ReaderScrollChrome articleKey="article-2" />
        <div data-reader-scroll data-testid="scroller">
          <div>内容</div>
        </div>
      </div>,
    );

    expect(scroller.scrollTop).toBe(0);
  });
});
