// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  addPhoneAction: vi.fn(),
  togglePhoneAction: vi.fn(),
  updateWhitelistUserAction: vi.fn(),
}));

vi.mock("@/actions/admin", () => ({
  addPhoneAction: mocks.addPhoneAction,
  togglePhoneAction: mocks.togglePhoneAction,
  updateWhitelistUserAction: mocks.updateWhitelistUserAction,
}));

import {
  AddPhoneForm,
  EditWhitelistUserDialog,
  TogglePhoneForm,
} from "@/components/admin/whitelist-forms";

beforeEach(() => {
  mocks.addPhoneAction.mockReset();
  mocks.togglePhoneAction.mockReset();
  mocks.updateWhitelistUserAction.mockReset();
});

afterEach(cleanup);

describe("AddPhoneForm", () => {
  it("点击添加用户在弹窗内默认提交读者与 3 年有效期并关闭弹窗", async () => {
    mocks.addPhoneAction.mockResolvedValue({ success: "手机号已加入白名单" });
    const user = userEvent.setup();
    render(<AddPhoneForm />);

    await user.click(screen.getByRole("button", { name: "添加用户" }));
    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "加入白名单" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mocks.addPhoneAction).toHaveBeenCalledTimes(1);
    const formData = mocks.addPhoneAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("phone")).toBe("13900139000");
    expect(formData.get("role")).toBe("READER");
    expect(formData.get("expiryPreset")).toBe("3y");
  });

  it("支持在弹窗内切换为管理员角色（永久有效）并提交", async () => {
    mocks.addPhoneAction.mockResolvedValue({ success: "管理员已加入白名单" });
    const user = userEvent.setup();
    render(<AddPhoneForm canManageAdmins />);

    await user.click(screen.getByRole("button", { name: "添加用户" }));
    await user.type(screen.getByLabelText("手机号"), "13900139009");
    await user.click(screen.getByRole("radio", { name: "管理员" }));
    await user.click(screen.getByRole("button", { name: "加入白名单" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const formData = mocks.addPhoneAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("role")).toBe("ADMIN");
    expect(formData.get("expiryPreset")).toBe("permanent");
  });

  it("普通管理员打开添加弹窗时不展示管理员角色选项", async () => {
    const user = userEvent.setup();
    render(<AddPhoneForm canManageAdmins={false} />);

    await user.click(screen.getByRole("button", { name: "添加用户" }));
    expect(screen.queryByRole("radio", { name: "管理员" })).not.toBeInTheDocument();
  });

  it("在弹窗内展示服务端校验错误", async () => {
    mocks.addPhoneAction.mockResolvedValue({ error: "该手机号已在白名单中" });
    const user = userEvent.setup();
    render(<AddPhoneForm />);

    await user.click(screen.getByRole("button", { name: "添加用户" }));
    await user.type(screen.getByLabelText("手机号"), "13900139000");
    await user.click(screen.getByRole("button", { name: "加入白名单" }));

    expect(await screen.findByText("该手机号已在白名单中")).toBeInTheDocument();
  });
});

describe("EditWhitelistUserDialog", () => {
  it("打开编辑弹窗提交新手机号与管理员角色", async () => {
    mocks.updateWhitelistUserAction.mockResolvedValue({ success: "用户信息已更新" });
    const user = userEvent.setup();
    render(
      <EditWhitelistUserDialog
        user={{
          id: "u-1",
          phone: "13900139000",
          role: "READER",
          disabled_at: null,
          expires_at: Date.UTC(2029, 11, 24),
          created_at: 0,
          updated_at: 0,
          last_login_at: null,
        }}
        isSelf={false}
        isInitialAdmin={false}
        canManageAdmins
      />,
    );

    await user.click(screen.getByRole("button", { name: "编辑" }));
    const phoneInput = screen.getByLabelText("手机号");
    await user.clear(phoneInput);
    await user.type(phoneInput, "13900139888");
    await user.click(screen.getByRole("radio", { name: "管理员" }));
    await user.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() => expect(mocks.updateWhitelistUserAction).toHaveBeenCalledTimes(1));
    const formData = mocks.updateWhitelistUserAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("id")).toBe("u-1");
    expect(formData.get("phone")).toBe("13900139888");
    expect(formData.get("role")).toBe("ADMIN");
  });

  it("已过期用户显示一键续期入口并默认预选 3 年有效期", async () => {
    mocks.updateWhitelistUserAction.mockResolvedValue({ success: "用户信息已更新" });
    const user = userEvent.setup();
    render(
      <EditWhitelistUserDialog
        user={{
          id: "u-exp",
          phone: "13900139002",
          role: "READER",
          disabled_at: null,
          expires_at: Date.UTC(2025, 0, 1),
          created_at: 0,
          updated_at: 0,
          last_login_at: null,
        }}
        isSelf={false}
        isInitialAdmin={false}
        isExpired
      />,
    );

    await user.click(screen.getByRole("button", { name: "续期" }));
    expect(screen.getByRole("radio", { name: "3 年" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() => expect(mocks.updateWhitelistUserAction).toHaveBeenCalledTimes(1));
    const formData = mocks.updateWhitelistUserAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("expiryPreset")).toBe("3y");
  });
});

describe("TogglePhoneForm", () => {
  it("点击停用弹出确认弹窗，确认后带 id 提交", async () => {
    const user = userEvent.setup();
    render(<TogglePhoneForm id="user-1" phone="13900139000" disabled={false} />);

    await user.click(screen.getByRole("button", { name: "停用" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("13900139000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "确认停用" }));

    await waitFor(() => expect(mocks.togglePhoneAction).toHaveBeenCalledTimes(1));
    const formData = mocks.togglePhoneAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("id")).toBe("user-1");
  });

  it("弹窗内取消时不提交", async () => {
    const user = userEvent.setup();
    render(<TogglePhoneForm id="user-1" phone="13900139000" disabled={false} />);

    await user.click(screen.getByRole("button", { name: "停用" }));
    await user.click(screen.getByRole("button", { name: "取消" }));

    expect(mocks.togglePhoneAction).not.toHaveBeenCalled();
  });

  it("已停用用户通过确认弹窗重新启用", async () => {
    const user = userEvent.setup();
    render(<TogglePhoneForm id="user-1" phone="13900139000" disabled />);

    await user.click(screen.getByRole("button", { name: "重新启用" }));
    await user.click(screen.getByRole("button", { name: "确认启用" }));

    await waitFor(() => expect(mocks.togglePhoneAction).toHaveBeenCalledTimes(1));
  });
});
