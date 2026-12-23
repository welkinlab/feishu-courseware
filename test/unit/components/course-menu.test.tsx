// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/components/reader/course-menu-panel", () => ({
  CourseMenuPanel: ({ onClose }: { onClose: () => void }) => (
    <button type="button" data-testid="course-menu-panel" onClick={onClose}>
      关闭面板
    </button>
  ),
}));

import { CourseMenu } from "@/components/reader/course-menu";

afterEach(cleanup);

describe("CourseMenu", () => {
  it("点击后才加载目录面板", async () => {
    const user = userEvent.setup();
    render(<CourseMenu articles={[]} user={null} />);

    expect(screen.getByRole("button", { name: "打开课程目录" })).toBeInTheDocument();
    expect(screen.queryByTestId("course-menu-panel")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "打开课程目录" }));

    expect(await screen.findByTestId("course-menu-panel")).toBeInTheDocument();
  });

  it("关闭面板后卸载", async () => {
    const user = userEvent.setup();
    render(<CourseMenu articles={[]} user={null} />);

    await user.click(screen.getByRole("button", { name: "打开课程目录" }));
    await user.click(await screen.findByTestId("course-menu-panel"));

    expect(screen.queryByTestId("course-menu-panel")).not.toBeInTheDocument();
  });
});
