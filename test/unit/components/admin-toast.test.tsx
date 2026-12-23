// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminToastViewport, showAdminToast } from "@/components/admin/admin-toast";

afterEach(cleanup);

describe("AdminToastViewport", () => {
  it("触发 showAdminToast 后展示反馈胶囊，点击可手动关闭", async () => {
    const user = userEvent.setup();
    render(<AdminToastViewport />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => {
      showAdminToast("站点信息已保存");
    });

    expect(screen.getByRole("status")).toHaveTextContent("站点信息已保存");

    await user.click(screen.getByRole("button", { name: "站点信息已保存" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
