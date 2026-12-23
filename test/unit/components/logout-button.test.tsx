// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/actions/auth", () => ({
  logoutAction: vi.fn(),
}));

import { LogoutButton } from "@/components/auth/logout-button";

afterEach(cleanup);

describe("LogoutButton", () => {
  it("渲染退出按钮和表单", () => {
    const { container } = render(<LogoutButton />);

    expect(screen.getByRole("button", { name: "退出" })).toBeInTheDocument();
    expect(container.querySelector("form")).toBeInTheDocument();
  });
});
