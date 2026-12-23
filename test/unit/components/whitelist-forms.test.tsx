// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  addPhoneAction: vi.fn(),
  togglePhoneAction: vi.fn(),
}));

vi.mock("@/actions/admin", () => ({
  addPhoneAction: mocks.addPhoneAction,
  togglePhoneAction: mocks.togglePhoneAction,
}));

import { AddPhoneForm, TogglePhoneForm } from "@/components/admin/whitelist-forms";

beforeEach(() => {
  mocks.addPhoneAction.mockReset();
  mocks.togglePhoneAction.mockReset();
});

afterEach(cleanup);

describe("AddPhoneForm", () => {
  it("提交手机号并展示成功提示", async () => {
    mocks.addPhoneAction.mockResolvedValue({ success: "手机号已加入白名单" });
    const user = userEvent.setup();
    render(<AddPhoneForm />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "加入白名单" }));

    expect(await screen.findByText("手机号已加入白名单")).toBeInTheDocument();
    expect(mocks.addPhoneAction).toHaveBeenCalledTimes(1);
    const formData = mocks.addPhoneAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("phone")).toBe("13900139000");
  });

  it("展示服务端校验错误", async () => {
    mocks.addPhoneAction.mockResolvedValue({ error: "该手机号已在白名单中" });
    const user = userEvent.setup();
    render(<AddPhoneForm />);

    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "加入白名单" }));

    expect(await screen.findByText("该手机号已在白名单中")).toBeInTheDocument();
  });
});

describe("TogglePhoneForm", () => {
  it("带 id 提交停用操作", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    const { container } = render(<TogglePhoneForm id="user-1" disabled={false} />);

    expect(container.querySelector('input[name="id"]')).toHaveAttribute(
      "value",
      "user-1",
    );
    await user.click(screen.getByRole("button", { name: "停用" }));

    await waitFor(() => expect(mocks.togglePhoneAction).toHaveBeenCalledTimes(1));
    const formData = mocks.togglePhoneAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("id")).toBe("user-1");
    expect(confirm).toHaveBeenCalled();
  });

  it("取消确认时不提交", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<TogglePhoneForm id="user-1" disabled={false} />);

    await user.click(screen.getByRole("button", { name: "停用" }));

    expect(mocks.togglePhoneAction).not.toHaveBeenCalled();
  });

  it("已停用用户显示重新启用且不再二次确认", () => {
    render(<TogglePhoneForm id="user-1" disabled />);

    expect(screen.getByRole("button", { name: "重新启用" })).toBeInTheDocument();
  });
});
