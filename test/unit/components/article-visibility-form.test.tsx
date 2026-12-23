// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/actions/admin", () => ({
  setArticleVisibilityAction: vi.fn(),
}));

import { ArticleVisibilityForm } from "@/components/admin/article-visibility-form";

afterEach(cleanup);

function hiddenValues(container: HTMLElement) {
  return Object.fromEntries(
    [...container.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map(
      (input) => [input.name, input.value],
    ),
  );
}

describe("ArticleVisibilityForm", () => {
  it("公开文章提供设为仅会员的操作", () => {
    const { container } = render(
      <ArticleVisibilityForm articleId="article-1" title="课程一" isPublic />,
    );

    expect(hiddenValues(container)).toEqual({
      articleId: "article-1",
      isPublic: "false",
    });
    expect(screen.getByRole("button", { name: "将《课程一》设为仅会员" })).toBeInTheDocument();
    expect(screen.getByText("设为仅会员")).toBeInTheDocument();
  });

  it("仅会员文章提供设为公开的操作", () => {
    const { container } = render(
      <ArticleVisibilityForm articleId="article-2" title="课程二" isPublic={false} />,
    );

    expect(hiddenValues(container)).toEqual({
      articleId: "article-2",
      isPublic: "true",
    });
    expect(screen.getByRole("button", { name: "将《课程二》设为公开" })).toBeInTheDocument();
    expect(screen.getByText("设为公开")).toBeInTheDocument();
  });
});
