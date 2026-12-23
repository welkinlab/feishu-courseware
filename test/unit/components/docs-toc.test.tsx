// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocsToc } from "@/components/reader/docs-toc";

afterEach(cleanup);

describe("DocsToc", () => {
  it("没有目录项时不渲染", () => {
    const { container } = render(<DocsToc headings={[]} onJump={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it("渲染章节并按锚点跳转", async () => {
    const user = userEvent.setup();
    const onJump = vi.fn();
    render(
      <DocsToc
        headings={[
          { anchor: "intro", text: "课程介绍", indentLevel: 1 },
          { anchor: "setup", text: "环境准备", indentLevel: 2 },
        ]}
        onJump={onJump}
      />,
    );

    expect(screen.getByRole("complementary", { name: "本文目录" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "环境准备" }));

    expect(onJump).toHaveBeenCalledWith("setup");
  });

  it("缺少锚点的条目禁用且不触发跳转", async () => {
    const user = userEvent.setup();
    const onJump = vi.fn();
    render(
      <DocsToc
        headings={[{ text: "暂无锚点", indentLevel: 1 }]}
        onJump={onJump}
      />,
    );

    const button = screen.getByRole("button", { name: "暂无锚点" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onJump).not.toHaveBeenCalled();
  });

  it("支持外部传入 activeAnchor 实时同步高亮状态", () => {
    const { rerender } = render(
      <DocsToc
        headings={[
          { anchor: "intro", text: "课程介绍", indentLevel: 1 },
          { anchor: "setup", text: "环境准备", indentLevel: 2 },
        ]}
        activeAnchor="intro"
        onJump={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "课程介绍" })).toHaveAttribute("aria-current", "location");
    expect(screen.getByRole("button", { name: "环境准备" })).not.toHaveAttribute("aria-current");

    rerender(
      <DocsToc
        headings={[
          { anchor: "intro", text: "课程介绍", indentLevel: 1 },
          { anchor: "setup", text: "环境准备", indentLevel: 2 },
        ]}
        activeAnchor="setup"
        onJump={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "环境准备" })).toHaveAttribute("aria-current", "location");
  });
});
