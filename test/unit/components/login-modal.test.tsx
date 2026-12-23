// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginModal } from "@/components/auth/login-modal";

const mocks = vi.hoisted(() => ({
  requestCodeAction: vi.fn(),
  verifyCodeAction: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/actions/auth", () => ({
  requestCodeAction: mocks.requestCodeAction,
  verifyCodeAction: mocks.verifyCodeAction,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
    refresh: mocks.refresh,
  }),
}));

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
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  HTMLElement.prototype.hasPointerCapture = vi.fn();
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  mocks.requestCodeAction.mockReset().mockResolvedValue({
    ok: true,
    message: "验证码已生成",
    demoCode: "123456",
  });
  mocks.verifyCodeAction.mockReset().mockResolvedValue({
    ok: true,
    next: "/?article=abc",
  });
  mocks.replace.mockReset();
  mocks.refresh.mockReset();
});

afterEach(cleanup);

describe("LoginModal", () => {
  it("先请求验证码，再用演示验证码登录并跳转", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/?article=abc" returnTo="/?article=abc" />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("登录飞书实战课件")).toBeInTheDocument();

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    expect(await screen.findByText("演示验证码")).toBeInTheDocument();
    expect(screen.getByText("123456")).toBeInTheDocument();
    expect(mocks.requestCodeAction).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText("6 位验证码"), "123456");
    await user.click(screen.getByRole("button", { name: "登录并继续" }));

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/?article=abc");
      expect(mocks.refresh).toHaveBeenCalled();
    });
  });

  it("请求失败时停留在手机号步骤并展示错误", async () => {
    mocks.requestCodeAction.mockResolvedValue({
      ok: false,
      error: "发送过于频繁，请稍后再试",
    });
    const user = userEvent.setup();
    render(<LoginModal open next="/" returnTo="/" />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    expect(await screen.findByText("发送过于频繁，请稍后再试")).toBeInTheDocument();
    expect(screen.queryByLabelText("6 位验证码")).not.toBeInTheDocument();
  });

  it("手机号输入过滤非数字并限制 11 位", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/" returnTo="/" />);

    const input = screen.getByLabelText("手机号");
    await user.type(input, "138abc00139000999");

    expect(input).toHaveValue("13800139000");
  });

  it("可以返回上一步更换手机号", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/" returnTo="/" />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    await screen.findByLabelText("6 位验证码");

    await user.click(screen.getByRole("button", { name: "更换手机号" }));

    expect(screen.getByLabelText("手机号")).toBeInTheDocument();
  });
});
