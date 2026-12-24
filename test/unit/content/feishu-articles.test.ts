import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(),
}));

vi.mock("@/lib/feishu/server", () => ({
  getAppAccessToken: mocks.getToken,
}));

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// 动态导入是刻意的：每个用例都要清空文章列表的进程内缓存。
async function loadModule() {
  return import("@/lib/content/feishu-articles");
}

function suppressLogs() {
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  mocks.getToken.mockReset();
  suppressLogs();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listPublishedArticles", () => {
  it("知识库权限失败时回退本地配置，并给出可读告警", async () => {
    mocks.getToken.mockRejectedValue(new Error("99991672 permission denied"));

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toHaveLength(8);
    expect(articles[0]).toMatchObject({
      id: "course-opening",
      title: "00| 课程开篇介绍",
    });
    expect(getArticleFeedInfo()).toMatchObject({
      source: "config",
      count: 8,
      warning: "应用缺少知识库读取权限（wiki:wiki:readonly）",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("从知识库读取 docx 节点，已有标题时跳过标题批查并缓存结果", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
              title: "Root",
              has_child: false,
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                space_id: "space-1",
                node_token: "doc-1",
                obj_token: "doc-token-1",
                obj_type: "docx",
                title: "01| 知识库标题",
                obj_edit_time: "1700000000",
                has_child: false,
              },
              {
                space_id: "space-1",
                node_token: "sheet-1",
                obj_token: "sheet-token-1",
                obj_type: "sheet",
                title: "表格",
                has_child: false,
              },
            ],
            has_more: false,
          },
        });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        throw new Error("已有真实标题时不应请求 batch_query");
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toEqual([
      {
        id: "doc-1",
        slug: "doc-1",
        title: "01| 知识库标题",
        summary: "",
        docUrl: "https://example.feishu.cn/docx/doc-token-1",
        publishedAt: 1_700_000_000_000,
      },
    ]);
    expect(getArticleFeedInfo()).toEqual({ source: "wiki", count: 1, warning: undefined });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await listPublishedArticles();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("知识库节点缺少标题时仍通过 batch_query 补齐", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
              title: "Root",
              has_child: false,
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                space_id: "space-1",
                node_token: "doc-1",
                obj_token: "doc-token-1",
                obj_type: "docx",
                title: "未命名文档",
                has_child: false,
              },
              {
                space_id: "space-1",
                node_token: "doc-2",
                obj_token: "secret-test",
                obj_type: "docx",
                title: "02| 已有标题",
                has_child: false,
              },
            ],
            has_more: false,
          },
        });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({
          code: 0,
          data: {
            metas: [{ doc_token: "doc-token-1", title: "01| 补查标题" }],
          },
        });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles.map((article) => article.title)).toEqual([
      "01| 补查标题",
      "02| 已有标题",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const batchCall = fetchMock.mock.calls.find(([input]) =>
      String(input).includes("/drive/v1/metas/batch_query"),
    );
    const body = JSON.parse(String(batchCall?.[1]?.body));
    expect(body.request_docs.map((doc: { doc_token: string }) => doc.doc_token)).toEqual([
      "doc-token-1",
    ]);
  });

  it("同时配置空间与根节点时跳过 get_node 额外往返", async () => {
    vi.stubEnv("FEISHU_WIKI_SPACE_ID", "space-1");
    vi.stubEnv("FEISHU_WIKI_ROOT_NODE_TOKEN", "root-node");
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        throw new Error("已配置空间与根节点时不应调用 get_node");
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        expect(new URL(url).searchParams.get("parent_node_token")).toBe("root-node");
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                space_id: "space-1",
                node_token: "doc-1",
                obj_token: "doc-token-1",
                obj_type: "docx",
                title: "01| 根节点子文档",
                has_child: false,
              },
            ],
            has_more: false,
          },
        });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toHaveLength(1);
    expect(articles[0]?.title).toBe("01| 根节点子文档");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("TTL 过期后先返回旧文章并在后台去重刷新", async () => {
    vi.stubEnv("FEISHU_WIKI_SPACE_ID", "space-1");
    vi.stubEnv("FEISHU_WIKI_ROOT_NODE_TOKEN", "root-node");
    vi.stubEnv("FEISHU_ARTICLES_TTL_MS", "1000");
    mocks.getToken.mockResolvedValue("app-token");

    let now = 1_700_000_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);

    const nodeResponse = (nodeToken: string, title: string) =>
      jsonResponse({
        code: 0,
        data: {
          items: [
            {
              space_id: "space-1",
              node_token: nodeToken,
              obj_token: `${nodeToken}-obj`,
              obj_type: "docx",
              title,
              has_child: false,
            },
          ],
          has_more: false,
        },
      });

    let resolveRefresh: ((response: Response) => void) | undefined;
    fetchMock
      .mockResolvedValueOnce(nodeResponse("doc-1", "旧标题"))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveRefresh = resolve;
          }),
      )
      .mockResolvedValueOnce(nodeResponse("doc-2", "新标题"));

    const { listPublishedArticles } = await loadModule();
    const initial = await listPublishedArticles();
    expect(initial.map((article) => article.title)).toEqual(["旧标题"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    now += 1500;
    const stale = await listPublishedArticles();
    expect(stale.map((article) => article.title)).toEqual(["旧标题"]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // 旧缓存仍在时再次调用会复用同一后台刷新，不会重复发起。
    const staleAgain = await listPublishedArticles();
    expect(staleAgain.map((article) => article.title)).toEqual(["旧标题"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveRefresh?.(nodeResponse("doc-2", "新标题"));
    await vi.waitFor(async () => {
      const refreshed = await listPublishedArticles();
      expect(refreshed.map((article) => article.title)).toEqual(["新标题"]);
    });
  });

  it("分批抓取子树时保持知识库顺序", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        const parent = new URL(url).searchParams.get("parent_node_token");
        if (!parent) {
          return jsonResponse({
            code: 0,
            data: {
              items: [
                {
                  space_id: "space-1",
                  node_token: "a",
                  obj_token: "doc-a",
                  obj_type: "docx",
                  title: "A",
                  has_child: true,
                },
                {
                  space_id: "space-1",
                  node_token: "b",
                  obj_token: "doc-b",
                  obj_type: "docx",
                  title: "B",
                  has_child: false,
                },
              ],
              has_more: false,
            },
          });
        }
        if (parent === "a") {
          return jsonResponse({
            code: 0,
            data: {
              items: [
                {
                  space_id: "space-1",
                  node_token: "c",
                  obj_token: "doc-c",
                  obj_type: "docx",
                  title: "C",
                  has_child: false,
                },
              ],
              has_more: false,
            },
          });
        }
        return jsonResponse({ code: 0, data: { items: [], has_more: false } });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({ code: 0, data: { metas: [] } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles.map((article) => article.id)).toEqual(["a", "c", "b"]);
  });

  it("知识库返回空列表时回退本地配置", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        return jsonResponse({ code: 0, data: { items: [], has_more: false } });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({ code: 0, data: { metas: [] } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toHaveLength(8);
    expect(getArticleFeedInfo()).toMatchObject({
      source: "config",
      count: 8,
      warning: "知识库未返回可展示的 docx 节点",
    });
  });
});
