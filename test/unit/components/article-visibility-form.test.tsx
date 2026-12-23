// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  setArticleVisibilityAction: vi.fn(),
}));

vi.mock("@/actions/admin", () => ({
  setArticleVisibilityAction: mocks.setArticleVisibilityAction,
}));

import { ArticleVisibilityForm } from "@/components/admin/article-visibility-form";

beforeEach(() => {
  mocks.setArticleVisibilityAction.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function hiddenValues(container: HTMLElement) {
  return Object.fromEntries(
    [...container.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map(
      (input) => [input.name, input.value],
    ),
  );
}

describe("ArticleVisibilityForm", () => {
  it("公开文章高亮公开并支持一键切换为仅会员", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ArticleVisibilityForm articleId="article-1" title="课程一" isPublic />,
    );

    expect(hiddenValues(container)).toEqual({
      articleId: "article-1",
      isPublic: "false",
    });
    expect(screen.getByRole("button", { name: "《课程一》当前为公开" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "将《课程一》设为仅会员" }));
    await waitFor(() => expect(mocks.setArticleVisibilityAction).toHaveBeenCalledTimes(1));
    const formData = mocks.setArticleVisibilityAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("articleId")).toBe("article-1");
    expect(formData.get("isPublic")).toBe("false");
  });

  it("仅会员文章高亮仅会员并支持一键切换为公开", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ArticleVisibilityForm articleId="article-2" title="课程二" isPublic={false} />,
    );

    expect(hiddenValues(container)).toEqual({
      articleId: "article-2",
      isPublic: "true",
    });
    expect(screen.getByRole("button", { name: "《课程二》当前为仅会员" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "将《课程二》设为公开" }));
    await waitFor(() => expect(mocks.setArticleVisibilityAction).toHaveBeenCalledTimes(1));
    const formData = mocks.setArticleVisibilityAction.mock.calls[0]?.[0] as FormData;
    expect(formData.get("articleId")).toBe("article-2");
    expect(formData.get("isPublic")).toBe("true");
  });
});
