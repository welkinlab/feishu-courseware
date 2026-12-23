// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  updateSiteSettingsAction: vi.fn(),
}));

vi.mock("@/actions/admin", () => ({
  updateSiteSettingsAction: mocks.updateSiteSettingsAction,
}));

import { SiteSettingsForm } from "@/components/admin/site-settings-form";

beforeEach(() => {
  mocks.updateSiteSettingsAction.mockReset();
});

afterEach(cleanup);

describe("SiteSettingsForm", () => {
  it("点击编辑打开站点设置弹窗，保存成功后关闭弹窗", async () => {
    mocks.updateSiteSettingsAction.mockResolvedValue({ success: "站点设置已保存" });
    const user = userEvent.setup();
    render(
      <SiteSettingsForm
        initialSettings={{ siteName: "予成WorkBuddy实战", siteSubtitle: "实战课程" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "编辑站点设置" }));
    const nameInput = screen.getByLabelText("站点名称");
    expect(nameInput).toHaveValue("予成WorkBuddy实战");

    await user.clear(nameInput);
    await user.type(nameInput, "新课件站");
    const subtitleInput = screen.getByLabelText("副标题");
    await user.clear(subtitleInput);
    await user.type(subtitleInput, "进阶版");

    await user.click(screen.getByRole("button", { name: "恢复默认" }));
    expect(nameInput).toHaveValue("予成WorkBuddy实战");

    await user.clear(nameInput);
    await user.type(nameInput, "新课件站");
    await user.click(screen.getByRole("button", { name: "保存设置" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const formData = mocks.updateSiteSettingsAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("siteName")).toBe("新课件站");
  });

  it("在弹窗内展示服务端校验错误", async () => {
    mocks.updateSiteSettingsAction.mockResolvedValue({ error: "请输入站点名称" });
    const user = userEvent.setup();
    render(
      <SiteSettingsForm
        initialSettings={{ siteName: "予成WorkBuddy实战", siteSubtitle: "" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "编辑站点设置" }));
    await user.click(screen.getByRole("button", { name: "保存设置" }));

    expect(await screen.findByText("请输入站点名称")).toBeInTheDocument();
  });
});
