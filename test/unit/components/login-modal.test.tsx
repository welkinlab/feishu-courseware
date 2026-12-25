// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginModal } from "@/components/auth/login-modal";
import { LoginModalHost, LoginTrigger } from "@/components/auth/login-modal-host";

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

vi.mock("@/components/auth/login-modal-lazy", async () => {
  const actual = await import("@/components/auth/login-modal");
  return { LoginModalLazy: actual.LoginModal };
});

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

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("LoginModal", () => {
  it("先请求验证码，再用演示验证码登录并跳转", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/?article=abc" onOpenChange={vi.fn()} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("登录飞书实战课件")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    expect(await screen.findByText("演示验证码")).toBeInTheDocument();
    expect(screen.getByText("123456")).toBeInTheDocument();
    expect(mocks.requestCodeAction).toHaveBeenCalledTimes(1);
    expect(mocks.replace).not.toHaveBeenCalled();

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
    render(<LoginModal open next="/" onOpenChange={vi.fn()} />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    expect(await screen.findByText("发送过于频繁，请稍后再试")).toBeInTheDocument();
    expect(screen.queryByLabelText("6 位验证码")).not.toBeInTheDocument();
  });

  it("手机号输入过滤非数字并限制 11 位", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/" onOpenChange={vi.fn()} />);

    const input = screen.getByLabelText("手机号");
    await user.type(input, "138abc00139000999");

    expect(input).toHaveValue("13800139000");
  });

  it("可以返回上一步更换手机号", async () => {
    const user = userEvent.setup();
    render(<LoginModal open next="/" onOpenChange={vi.fn()} />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    await screen.findByLabelText("6 位验证码");

    await user.click(screen.getByRole("button", { name: "更换手机号" }));

    expect(screen.getByLabelText("手机号")).toBeInTheDocument();
  });

  it("点击关闭按钮只关闭客户端状态并静默清理深链参数，不回退路由", async () => {
    window.history.replaceState(null, "", "/?article=abc&login=1&next=%2Fadmin");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<LoginModal open next="/?article=abc" onOpenChange={onOpenChange} />);

    await user.click(screen.getByRole("button", { name: "关闭" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/?article=abc");
    expect(window.location.search).toBe("?article=abc");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("按 Esc 关闭同样不触发路由回退，并清理 next 参数", async () => {
    window.history.replaceState(null, "", "/?article=abc&next=%2Fadmin");
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<LoginModal open next="/?article=abc" onOpenChange={onOpenChange} />);

    await user.keyboard("{Escape}");

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(window.location.search).toBe("?article=abc");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("点击登录入口仅在客户端打开弹窗，0 次路由回退", async () => {
    window.history.replaceState(null, "", "/?article=abc");
    const user = userEvent.setup();
    render(
      <>
        <LoginTrigger href="/?article=abc&login=1">登录</LoginTrigger>
        <LoginModalHost initialOpen={false} next="/?article=abc" siteName="飞书实战课件" />
      </>,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();

    await user.click(screen.getByRole("link", { name: "登录" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(window.location.search).toBe("?article=abc");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("?login=1 深链首次加载自动打开弹窗，关闭后清理参数且不回退路由", async () => {
    window.history.replaceState(null, "", "/?login=1&next=%2Fadmin");
    const user = userEvent.setup();
    render(<LoginModalHost initialOpen next="/admin" siteName="飞书实战课件" />);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("登录飞书实战课件")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(window.location.search).toBe("");
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
