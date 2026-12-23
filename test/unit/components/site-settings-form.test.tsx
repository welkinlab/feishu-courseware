// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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
  it("展示初始值并在保存后反馈成功提示", async () => {
    mocks.updateSiteSettingsAction.mockResolvedValue({ success: "站点设置已保存" });
    const user = userEvent.setup();
    render(
      <SiteSettingsForm
        initialSettings={{ siteName: "予成WorkBuddy实战", siteSubtitle: "实战课程" }}
      />,
    );

    const nameInput = screen.getByLabelText("站点名称");
    expect(nameInput).toHaveValue("予成WorkBuddy实战");

    await user.clear(nameInput);
    await user.type(nameInput, "新课件站");
    await user.click(screen.getByRole("button", { name: "保存设置" }));

    expect(await screen.findByText("站点设置已保存")).toBeInTheDocument();
    const formData = mocks.updateSiteSettingsAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get("siteName")).toBe("新课件站");
  });

  it("展示服务端校验错误", async () => {
    mocks.updateSiteSettingsAction.mockResolvedValue({ error: "请输入站点名称" });
    const user = userEvent.setup();
    render(
      <SiteSettingsForm
        initialSettings={{ siteName: "予成WorkBuddy实战", siteSubtitle: "" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "保存设置" }));

    expect(await screen.findByText("请输入站点名称")).toBeInTheDocument();
  });
});
