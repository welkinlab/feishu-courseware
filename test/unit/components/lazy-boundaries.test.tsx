// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/components/reader/article-doc-reader", async () =>
  import("@/test/stubs/components"),
);
vi.mock("@/components/auth/login-modal", async () => import("@/test/stubs/components"));

import { ArticleDocReaderLazy } from "@/components/reader/article-doc-reader-lazy";
import { LoginModalLazy } from "@/components/auth/login-modal-lazy";

afterEach(cleanup);

describe("lazy client boundaries", () => {
  it("按需加载正文组件", async () => {
    render(<ArticleDocReaderLazy articleSlug="article-1" phone="13900139000" />);

    expect(await screen.findByTestId("doc-reader")).toHaveTextContent(
      "article-1:13900139000",
    );
  });

  it("透传服务端预计算的 initialConfig，避免客户端重复鉴权", async () => {
    render(
      <ArticleDocReaderLazy
        articleSlug="article-1"
        initialConfig={{
          appId: "cli-test",
          timestamp: 1,
          nonceStr: "nonce",
          signature: "signature",
          url: "http://localhost:3001/",
          jsApiList: ["DocsComponent"],
          docUrl: "https://example.feishu.cn/docx/initial",
        }}
      />,
    );

    expect(await screen.findByTestId("doc-reader")).toHaveAttribute(
      "data-initial-config",
      "http://localhost:3001/|https://example.feishu.cn/docx/initial",
    );
  });

  it("按需加载登录弹窗", async () => {
    render(<LoginModalLazy open next="/" returnTo="/" />);

    expect(await screen.findByTestId("login-modal")).toHaveTextContent(
      "true:/:/",
    );
  });
});
